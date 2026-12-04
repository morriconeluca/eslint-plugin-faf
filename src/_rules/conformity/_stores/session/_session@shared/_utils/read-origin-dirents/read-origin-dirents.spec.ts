import { createFixture } from 'fs-fixture';
import nodeFs from 'node:fs';
import nodePath from 'node:path';
import { describe, expect, it } from 'vitest';

import { readOriginDirents } from './read-origin-dirents.util.js';

describe('readOriginDirents', () => {
  it('reads dirents recursively from an existing directory', async () => {
    const fixture = await createFixture({
      'nested/child.ts': 'export const child = 1;\n',
      'root.ts': 'export const root = 1;\n',
    });

    try {
      const dirents = readOriginDirents(fixture.path);
      const names = dirents.map((dirent) => dirent.name);
      expect(names).toContain('child.ts');
      expect(names).toContain('nested');
      expect(names).toContain('root.ts');
    } finally {
      await fixture.rm();
    }
  });

  it('returns an empty array when the origin does not exist', () => {
    const missing = nodePath.resolve('/path/does/not/exist/at/all');
    expect(readOriginDirents(missing)).toEqual([]);
  });

  it('does not descend recursively into ignored directories or directory symlinks', async () => {
    const fixture = await createFixture({
      '.cache/cached.txt': 'x',
      '.git/HEAD': 'ref: refs/heads/main\n',
      '.stryker-tmp/sandbox/a.ts': 'export const a = 1;\n',
      'coverage/index.html': '<html/>',
      'dist/index.js': 'export const x = 1;\n',
      'external-dir/inside.ts': 'export const inside = 1;\n',
      'origin/.git/config': 'core',
      'origin/node_modules/.cache/eslint-plugin-faf/records.cache': 'cache',
      'origin/src/app.ts': 'export const app = 1;\n',
      'reports/summary.json': '{}',
      'tmp/scratch.ts': 'export const scratch = 1;\n',
    });

    try {
      const origin = nodePath.join(fixture.path, 'origin');
      nodeFs.symlinkSync(
        nodePath.join(fixture.path, 'external-dir'),
        nodePath.join(origin, 'linked-dir')
      );

      const rootDirents = readOriginDirents(fixture.path);
      const rootNames = rootDirents.map((dirent) => dirent.name);
      expect(rootNames).toContain('app.ts');
      expect(rootNames).toContain('node_modules');
      expect(rootNames).toContain('.git');
      expect(rootNames).not.toContain('records.cache');
      expect(rootNames).not.toContain('HEAD');
      expect(rootNames).not.toContain('cached.txt');
      expect(rootNames).not.toContain('sandbox');
      expect(rootNames).not.toContain('index.js');
      expect(rootNames).not.toContain('index.html');
      expect(rootNames).not.toContain('summary.json');
      expect(rootNames).not.toContain('scratch.ts');

      const originDirents = readOriginDirents(origin);
      const originNames = originDirents.map((dirent) => dirent.name);
      expect(originNames).toContain('app.ts');
      expect(originNames).toContain('linked-dir');
      expect(originNames).not.toContain('inside.ts');
      expect(originNames).not.toContain('records.cache');
      expect(originNames).not.toContain('config');
    } finally {
      await fixture.rm();
    }
  });
});
