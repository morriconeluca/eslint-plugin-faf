import { createFixture } from 'fs-fixture';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { inspectOrigin } from './inspect-origin.util.js';

describe('inspectOrigin', () => {
  it('returns configuration outcome when origin directory does not exist', async () => {
    const fixture = await createFixture({});
    try {
      const result = inspectOrigin(
        path.join(fixture.path, 'missing'),
        'missing',
        fixture.path
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.outcome).toEqual({
          constraint: 'configuration/missing-origin',
          element: 'missing',
          family: 'configuration',
          message: "'missing' must be an existing tree origin directory",
          normativeReference: 'FAF §3',
          propertyPath: 'faf.locals',
        });
      }
    } finally {
      await fixture.rm();
    }
  });

  it('returns configuration outcome when origin is a file', async () => {
    const fixture = await createFixture({
      'file.ts': 'export const a = 1;',
    });
    try {
      const result = inspectOrigin(
        path.join(fixture.path, 'file.ts'),
        'file.ts',
        fixture.path
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.outcome).toEqual({
          constraint: 'configuration/invalid-origin',
          element: 'file.ts',
          family: 'configuration',
          message: "'file.ts' must be a directory",
          normativeReference: 'FAF §3',
          propertyPath: 'faf.locals',
        });
      }
    } finally {
      await fixture.rm();
    }
  });

  it('returns ok with isSymlink false for a regular directory origin', async () => {
    const fixture = await createFixture({
      'src/file.ts': 'export const a = 1;',
    });
    try {
      const result = inspectOrigin(
        path.join(fixture.path, 'src'),
        'src',
        fixture.path
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.isSymlink).toBe(false);
        expect(result.originReal).toBe('src');
      }
    } finally {
      await fixture.rm();
    }
  });

  it('returns invalid-origin outcome when origin is a broken symlink', async () => {
    const fixture = await createFixture({});
    try {
      fs.symlinkSync(
        path.join(fixture.path, 'nonexistent-target'),
        path.join(fixture.path, 'broken-origin'),
        'dir'
      );

      const result = inspectOrigin(
        path.join(fixture.path, 'broken-origin'),
        'broken-origin',
        fixture.path
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.outcome).toEqual({
          constraint: 'configuration/invalid-origin',
          element: 'broken-origin',
          family: 'configuration',
          message: "'broken-origin' must be a directory",
          normativeReference: 'FAF §3',
          propertyPath: 'faf.locals',
        });
      }
    } finally {
      await fixture.rm();
    }
  });

  it('returns ok with isSymlink true when origin is a valid directory symlink', async () => {
    const fixture = await createFixture({
      'real-target/file.ts': 'export const a = 1;',
    });
    try {
      fs.symlinkSync(
        path.join(fixture.path, 'real-target'),
        path.join(fixture.path, 'symlink-origin'),
        'dir'
      );

      const result = inspectOrigin(
        path.join(fixture.path, 'symlink-origin'),
        'symlink-origin',
        fixture.path
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.isSymlink).toBe(true);
        expect(result.originReal).toBe('real-target');
      }
    } finally {
      await fixture.rm();
    }
  });

  it('returns unverified outcome when origin directory access is forbidden by permission', async () => {
    const fixture = await createFixture({
      'locked/child/file.ts': 'export const a = 1;',
    });
    try {
      fs.chmodSync(path.join(fixture.path, 'locked'), 0);
      const result = inspectOrigin(
        path.join(fixture.path, 'locked/child'),
        'locked/child',
        fixture.path
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.outcome.family).toBe('unverified');
        expect(result.outcome.constraint).toBe('unverified/unreadable-origin');
        expect(result.outcome.normativeReference).toBe('FAF §3');
        expect(result.outcome.message).toContain(
          "'locked/child' could not be accessed:"
        );
      }
    } finally {
      fs.chmodSync(path.join(fixture.path, 'locked'), 0o700);
      await fixture.rm();
    }
  });

  it('detects symlinks in intermediate ancestor segments and canonicalizes symlinked baseDirectory', async () => {
    const fixture = await createFixture({
      'real-parent/src/file.ts': 'export const a = 1;',
      'workspace/src/file.ts': 'export const b = 1;',
    });
    try {
      fs.symlinkSync(
        path.join(fixture.path, 'real-parent'),
        path.join(fixture.path, 'linked-parent'),
        'dir'
      );
      fs.symlinkSync(
        path.join(fixture.path, 'workspace'),
        path.join(fixture.path, 'workspace-alias'),
        'dir'
      );

      const ancestorSymlinkResult = inspectOrigin(
        path.join(fixture.path, 'linked-parent/src'),
        'linked-parent/src',
        fixture.path
      );
      expect(ancestorSymlinkResult).toEqual({
        isSymlink: true,
        ok: true,
        originReal: 'real-parent/src',
      });

      const aliasBaseResult = inspectOrigin(
        path.join(fixture.path, 'workspace-alias/src'),
        'src',
        path.join(fixture.path, 'workspace-alias')
      );
      expect(aliasBaseResult).toEqual({
        isSymlink: false,
        ok: true,
        originReal: 'src',
      });
    } finally {
      await fixture.rm();
    }
  });

  it('returns unverified/unreadable-origin when origin is a cyclic symlink', async () => {
    const fixture = await createFixture({});
    try {
      fs.symlinkSync(
        path.join(fixture.path, 'loop-b'),
        path.join(fixture.path, 'loop-a'),
        'dir'
      );
      fs.symlinkSync(
        path.join(fixture.path, 'loop-a'),
        path.join(fixture.path, 'loop-b'),
        'dir'
      );

      const result = inspectOrigin(
        path.join(fixture.path, 'loop-a'),
        'loop-a',
        fixture.path
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.outcome.constraint).toBe('unverified/unreadable-origin');
      }
    } finally {
      await fixture.rm();
    }
  });

  it('handles nonexistent baseDirectory fallback and EACCES on symlinked origin target', async () => {
    const fixture = await createFixture({
      'locked/target/file.ts': 'export const a = 1;',
      'src/file.ts': 'export const b = 1;',
    });
    const lockedPath = path.join(fixture.path, 'locked');
    try {
      fs.symlinkSync(
        path.join(lockedPath, 'target'),
        path.join(fixture.path, 'locked-link'),
        'dir'
      );
      fs.chmodSync(lockedPath, 0);

      const lockedLinkResult = inspectOrigin(
        path.join(fixture.path, 'locked-link'),
        'locked-link',
        fixture.path
      );
      expect(lockedLinkResult.ok).toBe(false);
      if (!lockedLinkResult.ok) {
        expect(lockedLinkResult.outcome.constraint).toBe(
          'unverified/unreadable-origin'
        );
      }

      const missingBaseResult = inspectOrigin(
        path.join(fixture.path, 'src'),
        'src',
        path.join(fixture.path, 'missing-base')
      );
      expect(missingBaseResult.ok).toBe(true);
    } finally {
      fs.chmodSync(lockedPath, 0o700);
      await fixture.rm();
    }
  });
});
