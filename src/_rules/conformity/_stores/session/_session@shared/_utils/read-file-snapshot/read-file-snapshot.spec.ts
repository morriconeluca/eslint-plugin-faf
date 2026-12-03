import { createFixture } from 'fs-fixture';
import nodeFs from 'node:fs';
import nodePath from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { readFileSnapshot } from './read-file-snapshot.util.js';

describe('readFileSnapshot', () => {
  it('returns text and canonical path for a regular file', async () => {
    const fixture = await createFixture({
      'faf.config.ts': 'export default { faf: { locals: [] } };',
    });

    try {
      const filePath = nodePath.join(fixture.path, 'faf.config.ts');
      const snapshot = readFileSnapshot(filePath);
      expect(snapshot).toEqual({
        canonicalPath: nodePath.join(
          nodeFs.realpathSync(fixture.path),
          'faf.config.ts'
        ),
        present: true,
        text: 'export default { faf: { locals: [] } };',
      });
    } finally {
      await fixture.rm();
    }
  });

  it('returns absent when the path is missing or not a file', async () => {
    const fixture = await createFixture({
      nested: {},
    });

    try {
      expect(
        readFileSnapshot(nodePath.join(fixture.path, 'missing.ts')).present
      ).toBe(false);
      expect(
        readFileSnapshot(nodePath.join(fixture.path, 'nested')).present
      ).toBe(false);
      expect(readFileSnapshot('bad\0path').present).toBe(false);
    } finally {
      await fixture.rm();
    }
  });

  it('canonicalizes directories and file paths without dereferencing file symlinks', async () => {
    const fixture = await createFixture({
      'outside.ts': 'export const outside = 1;\n',
      'real/src/a.ts': 'export const a = 1;\n',
    });

    try {
      const realDirectory = nodeFs.realpathSync(
        nodePath.join(fixture.path, 'real')
      );
      const linkDirectory = nodePath.join(fixture.path, 'link');
      nodeFs.symlinkSync(realDirectory, linkDirectory);

      const fileSymlink = nodePath.join(realDirectory, 'src/link.ts');
      nodeFs.symlinkSync(
        nodePath.join(fixture.path, 'outside.ts'),
        fileSymlink
      );

      expect(readFileSnapshot(linkDirectory, 'directory').canonicalPath).toBe(
        realDirectory
      );
      expect(
        readFileSnapshot(nodePath.join(linkDirectory, 'src/a.ts')).canonicalPath
      ).toBe(nodePath.join(realDirectory, 'src/a.ts'));
      expect(
        readFileSnapshot(nodePath.join(linkDirectory, 'missing/sub/file.ts'))
          .canonicalPath
      ).toBe(nodePath.join(realDirectory, 'missing/sub/file.ts'));
      expect(readFileSnapshot(fileSymlink).canonicalPath).toBe(fileSymlink);

      const readSpy = vi.spyOn(nodeFs, 'readFileSync');
      try {
        expect(
          readFileSnapshot(nodePath.join(linkDirectory, 'src/a.ts'), 'path')
        ).toEqual({
          canonicalPath: nodePath.join(realDirectory, 'src/a.ts'),
          present: false,
        });
        expect(readFileSnapshot(linkDirectory, 'directory')).toEqual({
          canonicalPath: realDirectory,
          present: false,
        });
        expect(readSpy).not.toHaveBeenCalled();
      } finally {
        readSpy.mockRestore();
      }

      const rootPath = nodePath.parse(fixture.path).root;
      expect(readFileSnapshot(rootPath).canonicalPath).toBe(rootPath);

      const spy = vi.spyOn(nodeFs, 'realpathSync').mockImplementation(() => {
        nodeFs.statSync(nodePath.join(fixture.path, 'missing-sentinel'));
        return '';
      });
      try {
        expect(readFileSnapshot(linkDirectory, 'directory').canonicalPath).toBe(
          nodePath.resolve(linkDirectory)
        );
      } finally {
        spy.mockRestore();
      }
    } finally {
      await fixture.rm();
    }
  });
});
