import { createFixture } from 'fs-fixture';
import nodeFs from 'node:fs';
import nodePath from 'node:path';
import { describe, expect, it } from 'vitest';

import { readFileFingerprints } from './read-file-fingerprints.util.js';

describe('readFileFingerprints', () => {
  it('records mtime and size, and a missing file as an absent fingerprint', async () => {
    const fixture = await createFixture({
      'faf.config.ts': 'export default {};\n',
    });

    try {
      const filePath = nodePath.join(fixture.path, 'faf.config.ts');
      const missingPath = nodePath.join(fixture.path, 'missing.ts');
      const fingerprints = readFileFingerprints({
        watchedFiles: [filePath, missingPath],
      });
      expect(fingerprints.watchedFiles.get(filePath)?.size).toBeGreaterThan(0);
      expect(fingerprints.watchedFiles.get(missingPath)).toEqual({
        mtimeMs: -1,
        path: missingPath,
        size: -1,
      });
      expect(fingerprints.treeOrigins.size).toBe(0);
    } finally {
      await fixture.rm();
    }
  });

  it('records tree origin directory and all contained files recursively separately from watchedFiles', async () => {
    const fixture = await createFixture({
      'src/_utils/widget/index.ts': 'export const widget = 1;\n',
    });

    try {
      const srcDirectory = nodePath.join(fixture.path, 'src');
      const childFile = nodePath.join(
        fixture.path,
        'src/_utils/widget/index.ts'
      );
      const fingerprints = readFileFingerprints({
        treeOrigins: [srcDirectory],
        watchedFiles: [nodePath.join(srcDirectory, 'package.json')],
      });
      const originEntry = fingerprints.treeOrigins.get(srcDirectory);
      expect(originEntry?.origin.mtimeMs).toBeGreaterThan(0);
      expect(originEntry?.entries.get(childFile)?.size).toBeGreaterThan(0);
      expect(
        originEntry?.entries.has(nodePath.join(srcDirectory, 'package.json'))
      ).toBe(false);
    } finally {
      await fixture.rm();
    }
  });

  it('records an absent fingerprint when a tree origin does not exist', () => {
    const missingDirectory = nodePath.resolve('/path/does/not/exist/origin');
    const fingerprints = readFileFingerprints({
      treeOrigins: [missingDirectory],
    });
    expect(fingerprints.treeOrigins.get(missingDirectory)).toEqual({
      entries: new Map(),
      origin: {
        mtimeMs: -1,
        path: missingDirectory,
        size: -1,
      },
    });
  });

  it('records broken symlinks inside a tree origin using lstat and handles ELOOP safely', async () => {
    const fixture = await createFixture({
      'src/real.ts': 'export const real = 1;\n',
    });

    try {
      const srcDirectory = nodePath.join(fixture.path, 'src');
      const brokenLink = nodePath.join(srcDirectory, 'broken-link.ts');
      const realPath = nodePath.join(srcDirectory, 'real.ts');
      nodeFs.symlinkSync('missing-target.ts', brokenLink);

      const loopLink = nodePath.join(fixture.path, 'loop');
      nodeFs.symlinkSync(loopLink, loopLink);
      const loopChild = nodePath.join(loopLink, 'child.ts');

      const fingerprints = readFileFingerprints({
        treeOrigins: [srcDirectory, loopChild],
        watchedFiles: [loopLink],
      });
      const originEntry = fingerprints.treeOrigins.get(srcDirectory);
      expect(originEntry?.entries.get(realPath)?.size).toBeGreaterThan(0);
      expect(originEntry?.entries.get(brokenLink)?.mtimeMs).toBeGreaterThan(0);
      expect(fingerprints.watchedFiles.get(loopLink)).toEqual({
        mtimeMs: -1,
        path: loopLink,
        size: -1,
      });
      expect(fingerprints.treeOrigins.get(loopChild)).toEqual({
        entries: new Map(),
        origin: {
          mtimeMs: -1,
          path: loopChild,
          size: -1,
        },
      });
    } finally {
      await fixture.rm();
    }
  });

  it('returns empty maps when input has no watched files or tree origins', () => {
    const fingerprints = readFileFingerprints({});
    expect(fingerprints.watchedFiles.size).toBe(0);
    expect(fingerprints.treeOrigins.size).toBe(0);
  });
});
