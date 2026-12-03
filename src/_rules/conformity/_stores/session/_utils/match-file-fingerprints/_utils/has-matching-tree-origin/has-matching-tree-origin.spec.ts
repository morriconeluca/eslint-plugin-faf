import { createFixture } from 'fs-fixture';
import nodeFs from 'node:fs';
import nodePath from 'node:path';
import { describe, expect, it } from 'vitest';

import type {
  TFileFingerprint,
  TTreeOriginFingerprints,
} from '../../../../_session@shared/_types/file-fingerprint.type.js';

import { hasMatchingTreeOrigin } from './has-matching-tree-origin.util.js';

const originMap = (
  origin: string,
  originFingerprint: TFileFingerprint,
  entryList: readonly TFileFingerprint[]
): ReadonlyMap<string, TTreeOriginFingerprints> =>
  new Map([
    [
      origin,
      {
        entries: new Map(entryList.map((entry) => [entry.path, entry])),
        origin: originFingerprint,
      },
    ],
  ]);

const statFingerprint = (
  entryPath: string,
  stat: nodeFs.Stats
): TFileFingerprint => ({
  mtimeMs: stat.mtimeMs,
  path: entryPath,
  size: stat.size,
});

describe('hasMatchingTreeOrigin', () => {
  it('returns true when tree origin contents match disk state', async () => {
    const fixture = await createFixture({
      'src/a.ts': 'export const a = 1;\n',
    });

    try {
      const origin = nodePath.join(fixture.path, 'src');
      const originStat = nodeFs.lstatSync(origin);
      const child = nodePath.join(origin, 'a.ts');
      const childStat = nodeFs.lstatSync(child);

      const expected = originMap(origin, statFingerprint(origin, originStat), [
        statFingerprint(child, childStat),
      ]);

      expect(hasMatchingTreeOrigin(expected, origin)).toBe(true);
    } finally {
      await fixture.rm();
    }
  });

  it('returns false when a file is added, renamed, or removed from the origin', async () => {
    const fixture = await createFixture({
      'src/a.ts': 'export const a = 1;\n',
    });

    try {
      const origin = nodePath.join(fixture.path, 'src');
      const originStat = nodeFs.lstatSync(origin);
      const child = nodePath.join(origin, 'a.ts');
      const childStat = nodeFs.lstatSync(child);
      const childFp = statFingerprint(child, childStat);

      const expected = originMap(origin, statFingerprint(origin, originStat), [
        childFp,
      ]);

      nodeFs.writeFileSync(
        nodePath.join(origin, 'b.ts'),
        'export const b = 2;\n'
      );
      expect(hasMatchingTreeOrigin(expected, origin)).toBe(false);

      nodeFs.rmSync(nodePath.join(origin, 'b.ts'));
      nodeFs.rmSync(child);
      expect(hasMatchingTreeOrigin(expected, origin)).toBe(false);

      const otherPath = nodePath.join(origin, 'other.ts');
      nodeFs.writeFileSync(otherPath, 'export const other = 1;\n');
      const updatedOriginStat = nodeFs.lstatSync(origin);
      const mismatchedKeyExpected = originMap(
        origin,
        statFingerprint(origin, updatedOriginStat),
        [childFp]
      );
      expect(hasMatchingTreeOrigin(mismatchedKeyExpected, origin)).toBe(false);
    } finally {
      await fixture.rm();
    }
  });

  it('returns false when tree origin stat is modified or missing', async () => {
    const fixture = await createFixture({
      'src/a.ts': 'export const a = 1;\n',
    });

    try {
      const origin = nodePath.join(fixture.path, 'src');
      const originStat = nodeFs.lstatSync(origin);
      const child = nodePath.join(origin, 'a.ts');
      const childFp = statFingerprint(child, nodeFs.lstatSync(child));

      const modifiedSize = originMap(
        origin,
        {
          mtimeMs: originStat.mtimeMs,
          path: origin,
          size: originStat.size + 1,
        },
        [childFp]
      );
      expect(hasMatchingTreeOrigin(modifiedSize, origin)).toBe(false);

      const modifiedMtime = originMap(
        origin,
        {
          mtimeMs: originStat.mtimeMs + 5000,
          path: origin,
          size: originStat.size,
        },
        [childFp]
      );
      expect(hasMatchingTreeOrigin(modifiedMtime, origin)).toBe(false);

      const missing = nodePath.join(fixture.path, 'missing');
      expect(hasMatchingTreeOrigin(modifiedMtime, missing)).toBe(false);
      expect(
        hasMatchingTreeOrigin(
          originMap(missing, { mtimeMs: 1234, path: missing, size: 50 }, []),
          missing
        )
      ).toBe(false);
      expect(
        hasMatchingTreeOrigin(
          originMap(missing, { mtimeMs: -1, path: missing, size: -1 }, []),
          missing
        )
      ).toBe(true);
    } finally {
      await fixture.rm();
    }
  });

  it('matches broken symlinks via lstat and handles ELOOP safely', async () => {
    const fixture = await createFixture({
      'src/a.ts': 'export const a = 1;\n',
    });

    try {
      const origin = nodePath.join(fixture.path, 'src');
      const child = nodePath.join(origin, 'a.ts');
      const childFp = statFingerprint(child, nodeFs.lstatSync(child));
      const brokenLink = nodePath.join(origin, 'broken-link.ts');
      await nodeFs.promises.symlink(
        nodePath.join(fixture.path, 'nonexistent.ts'),
        brokenLink
      );
      const originFp = statFingerprint(origin, nodeFs.lstatSync(origin));
      const brokenStat = nodeFs.lstatSync(brokenLink);
      const brokenFp = statFingerprint(brokenLink, brokenStat);

      const withBrokenLinkValid = originMap(origin, originFp, [
        brokenFp,
        childFp,
      ]);
      expect(hasMatchingTreeOrigin(withBrokenLinkValid, origin)).toBe(true);

      const withBrokenLinkInvalid = originMap(origin, originFp, [
        {
          mtimeMs: brokenStat.mtimeMs + 100,
          path: brokenLink,
          size: brokenStat.size,
        },
        childFp,
      ]);
      expect(hasMatchingTreeOrigin(withBrokenLinkInvalid, origin)).toBe(false);

      const alteredChildSize = originMap(origin, originFp, [
        brokenFp,
        { mtimeMs: childFp.mtimeMs, path: child, size: childFp.size + 1 },
      ]);
      expect(hasMatchingTreeOrigin(alteredChildSize, origin)).toBe(false);

      const loopLink = nodePath.join(fixture.path, 'loop');
      nodeFs.symlinkSync(loopLink, loopLink);
      const loopChild = nodePath.join(loopLink, 'origin');
      const loopExpected = originMap(
        loopChild,
        { mtimeMs: -1, path: loopChild, size: -1 },
        []
      );
      expect(hasMatchingTreeOrigin(loopExpected, loopChild)).toBe(true);
    } finally {
      await fixture.rm();
    }
  });
});
