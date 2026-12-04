import { createFixture } from 'fs-fixture';
import nodeFs from 'node:fs';
import nodePath from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import type { TAnchoredOutcome } from '../../_conformity@shared/_types/anchored-outcome.type.js';

import { createOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';
import { session } from './session.store.js';

const configSource = `export default { faf: { locals: [{ roles: [{ name: "util", category: "_utils" }], rootLayers: ["src"] }] } };`;

const conformingTree = {
  'external/helper.ts': 'export const helper = 1;\n',
  'faf.config.ts': configSource,
  'package.json': JSON.stringify({ type: 'module' }),
  'shared.js': 'export const shared = 1;\n',
  'src/_utils/widget/index.ts': "export { widget } from './widget.util.js';\n",
  'src/_utils/widget/widget.util.ts': 'export const widget = 1;\n',
};

describe('session', () => {
  beforeEach(() => {
    session.clear();
  });

  it('returns a miss before saving and a hit afterwards for matching files', async () => {
    const fixture = await createFixture(conformingTree);

    try {
      const realRoot = nodeFs.realpathSync(fixture.path);
      const configPath = nodePath.join(realRoot, 'faf.config.ts');
      const indexFile = nodePath.join(realRoot, 'src/_utils/widget/index.ts');
      const widgetFile = nodePath.join(
        fixture.path,
        'src/_utils/widget/widget.util.ts'
      );
      const indexText = "export { widget } from './widget.util.js';\n";

      const initial = session.lookup({
        configPath: 'faf.config.ts',
        filename: indexFile,
        sourceText: indexText,
        workingDirectory: fixture.path,
      });
      expect(initial).toEqual({
        configPath,
        filename: indexFile,
        hit: false,
        overlayKey: '',
        overlayText: null,
      });
      if (initial.hit) {
        return;
      }

      const anchored: readonly TAnchoredOutcome[] = [
        {
          anchorPath: indexFile,
          outcome: createOutcome.unverified('unverified/unresolved-import', {
            element: 'src/_utils/widget/index.ts',
            reason: 'missing',
          }),
          position: { column: 1, line: 1 },
        },
      ];
      session.save({
        baseDirectory: fixture.path,
        byFile: new Map([[indexFile, anchored]]),
        configPath: initial.configPath,
        externalFiles: [nodePath.join(fixture.path, 'external/helper.ts')],
        loadedFiles: [nodePath.join(fixture.path, 'shared.js')],
        overrideKey: initial.overlayKey,
        treeOrigins: [nodePath.join(fixture.path, 'src')],
      });

      const hitOnIndex = session.lookup({
        configPath,
        filename: indexFile,
        sourceText: indexText,
        workingDirectory: fixture.path,
      });
      expect(hitOnIndex).toEqual({ hit: true, outcomes: anchored });

      const hitOnConfig = session.lookup({
        configPath,
        filename: configPath,
        sourceText: configSource,
        workingDirectory: fixture.path,
      });
      expect(hitOnConfig).toEqual({ hit: true, outcomes: [] });

      const hitOnWidget = session.lookup({
        configPath,
        filename: widgetFile,
        sourceText: 'export const widget = 1;\n',
        workingDirectory: fixture.path,
      });
      expect(hitOnWidget).toEqual({ hit: true, outcomes: [] });
    } finally {
      await fixture.rm();
    }
  });

  it('invalidates the memo when the linted source overlay changes', async () => {
    const fixture = await createFixture(conformingTree);

    try {
      const realRoot = nodeFs.realpathSync(fixture.path);
      const configPath = nodePath.join(realRoot, 'faf.config.ts');
      const filename = nodePath.join(realRoot, 'src/_utils/widget/index.ts');
      const diskText = "export { widget } from './widget.util.js';\n";

      session.save({
        baseDirectory: fixture.path,
        byFile: new Map(),
        configPath,
        externalFiles: [],
        loadedFiles: [],
        overrideKey: '',
        treeOrigins: [nodePath.join(fixture.path, 'src')],
      });

      const unsavedText = 'export const edited = 2;\n';
      const miss = session.lookup({
        configPath,
        filename,
        sourceText: unsavedText,
        workingDirectory: fixture.path,
      });
      expect(miss).toEqual({
        configPath,
        filename,
        hit: false,
        overlayKey: `${filename}\0${unsavedText}`,
        overlayText: unsavedText,
      });

      if (!miss.hit) {
        session.save({
          baseDirectory: fixture.path,
          byFile: new Map(),
          configPath: miss.configPath,
          externalFiles: [],
          loadedFiles: [],
          overrideKey: miss.overlayKey,
          treeOrigins: [nodePath.join(fixture.path, 'src')],
        });
      }

      expect(
        session.lookup({
          configPath,
          filename,
          sourceText: unsavedText,
          workingDirectory: fixture.path,
        }).hit
      ).toBe(true);
      expect(
        session.lookup({
          configPath,
          filename,
          sourceText: diskText,
          workingDirectory: fixture.path,
        }).hit
      ).toBe(false);
    } finally {
      await fixture.rm();
    }
  });

  it('invalidates the memo when watched configuration, loaded, package, tsconfig, or external files change', async () => {
    const fixture = await createFixture({
      ...conformingTree,
      'configs/faf.config.ts': configSource,
    });

    try {
      const configPath = nodePath.join(fixture.path, 'configs/faf.config.ts');
      const baseDirectory = nodePath.join(fixture.path, 'configs');
      const filename = nodePath.join(
        fixture.path,
        'src/_utils/widget/index.ts'
      );
      const query = {
        configPath,
        filename,
        sourceText: "export { widget } from './widget.util.js';\n",
        workingDirectory: fixture.path,
      };
      const saveSnapshot = (): void => {
        session.save({
          baseDirectory,
          byFile: new Map(),
          configPath,
          externalFiles: [nodePath.join(fixture.path, 'external/helper.ts')],
          loadedFiles: [nodePath.join(fixture.path, 'shared.js')],
          overrideKey: '',
          treeOrigins: [nodePath.join(fixture.path, 'src')],
        });
      };

      saveSnapshot();
      expect(session.lookup(query).hit).toBe(true);

      nodeFs.writeFileSync(
        nodePath.join(fixture.path, 'shared.js'),
        'export const shared = 2;\n'
      );
      expect(session.lookup(query).hit).toBe(false);

      saveSnapshot();
      nodeFs.writeFileSync(
        nodePath.join(fixture.path, 'package.json'),
        JSON.stringify({ description: 'updated', type: 'module' })
      );
      expect(session.lookup(query).hit).toBe(false);

      saveSnapshot();
      nodeFs.writeFileSync(
        nodePath.join(baseDirectory, 'package.json'),
        JSON.stringify({ type: 'module' })
      );
      expect(session.lookup(query).hit).toBe(false);

      saveSnapshot();
      nodeFs.writeFileSync(
        nodePath.join(baseDirectory, 'tsconfig.json'),
        JSON.stringify({ compilerOptions: { strict: true } })
      );
      expect(session.lookup(query).hit).toBe(false);

      saveSnapshot();
      nodeFs.rmSync(nodePath.join(baseDirectory, 'tsconfig.json'));
      expect(session.lookup(query).hit).toBe(false);

      saveSnapshot();
      nodeFs.writeFileSync(
        nodePath.join(fixture.path, 'external/helper.ts'),
        'export const helper = 2;\n'
      );
      expect(session.lookup(query).hit).toBe(false);
    } finally {
      await fixture.rm();
    }
  });

  it('invalidates the memo for untracked external files under baseDirectory while ignoring outside files', async () => {
    const fixture = await createFixture({
      'outside/script.ts': 'export const outside = 1;\n',
      'repo/faf.config.ts': configSource,
      'repo/package.json': JSON.stringify({ type: 'module' }),
      'repo/src/_utils/widget/index.ts':
        "export { widget } from './widget.util.js';\n",
      'repo/src/_utils/widget/widget.util.ts': 'export const widget = 1;\n',
    });

    try {
      const baseDirectory = nodePath.join(fixture.path, 'repo');
      const configPath = nodePath.join(baseDirectory, 'faf.config.ts');
      const srcOrigin = nodePath.join(baseDirectory, 'src');
      const externalFile = nodePath.join(baseDirectory, 'scripts/bad.ts');
      const outsideFile = nodePath.join(fixture.path, 'outside/script.ts');

      session.save({
        baseDirectory,
        byFile: new Map(),
        configPath,
        externalFiles: [],
        loadedFiles: [],
        overrideKey: '',
        treeOrigins: [srcOrigin],
      });

      nodeFs.mkdirSync(nodePath.dirname(externalFile), { recursive: true });
      nodeFs.writeFileSync(externalFile, 'export const bad = 1;\n');

      const missOnNewExternal = session.lookup({
        configPath,
        filename: externalFile,
        sourceText: 'export const bad = 1;\n',
        workingDirectory: baseDirectory,
      });
      expect(missOnNewExternal.hit).toBe(false);

      session.save({
        baseDirectory,
        byFile: new Map(),
        configPath,
        externalFiles: [externalFile],
        loadedFiles: [],
        overrideKey: '',
        treeOrigins: [srcOrigin],
      });
      expect(
        session.lookup({
          configPath,
          filename: externalFile,
          sourceText: 'export const bad = 1;\n',
          workingDirectory: baseDirectory,
        }).hit
      ).toBe(true);

      expect(
        session.lookup({
          configPath,
          filename: outsideFile,
          sourceText: 'export const outside = 1;\n',
          workingDirectory: baseDirectory,
        }).hit
      ).toBe(true);
    } finally {
      await fixture.rm();
    }
  });

  it('hits when origin is dot without package.json, with broken symlinks, and with cache writes under node_modules', async () => {
    const fixture = await createFixture({
      'a.ts': 'export const a = 1;\n',
      'b.ts': 'export const b = 2;\n',
      'faf.config.ts': configSource,
    });

    try {
      const configPath = nodePath.join(fixture.path, 'faf.config.ts');
      const fileA = nodePath.join(fixture.path, 'a.ts');
      const fileB = nodePath.join(fixture.path, 'b.ts');
      nodeFs.symlinkSync(
        nodePath.join(fixture.path, 'missing-target.ts'),
        nodePath.join(fixture.path, 'broken.ts')
      );
      const cacheDirectory = nodePath.join(
        fixture.path,
        'node_modules/.cache/eslint-plugin-faf'
      );
      nodeFs.mkdirSync(cacheDirectory, { recursive: true });
      nodeFs.writeFileSync(nodePath.join(cacheDirectory, 'records.cache'), '1');

      session.save({
        baseDirectory: fixture.path,
        byFile: new Map(),
        configPath,
        externalFiles: [],
        loadedFiles: [],
        overrideKey: '',
        treeOrigins: [fixture.path],
      });

      nodeFs.writeFileSync(nodePath.join(cacheDirectory, 'records.cache'), '2');

      expect(
        session.lookup({
          configPath,
          filename: fileA,
          sourceText: 'export const a = 1;\n',
          workingDirectory: fixture.path,
        }).hit
      ).toBe(true);
      expect(
        session.lookup({
          configPath,
          filename: fileB,
          sourceText: 'export const b = 2;\n',
          workingDirectory: fixture.path,
        }).hit
      ).toBe(true);
    } finally {
      await fixture.rm();
    }
  });

  it('aligns canonical and lexical paths across symlinked directories', async () => {
    const fixture = await createFixture({
      'real/faf.config.ts': configSource,
      'real/package.json': JSON.stringify({ type: 'module' }),
      'real/src/a.ts': 'export const a = 1;\n',
    });

    try {
      const realDirectory = nodeFs.realpathSync(
        nodePath.join(fixture.path, 'real')
      );
      const linkDirectory = nodePath.join(fixture.path, 'link');
      nodeFs.symlinkSync(realDirectory, linkDirectory);

      const canonicalConfig = nodePath.join(realDirectory, 'faf.config.ts');
      const lexicalConfig = nodePath.join(linkDirectory, 'faf.config.ts');
      const canonicalFile = nodePath.join(realDirectory, 'src/a.ts');
      const lexicalFile = nodePath.join(linkDirectory, 'src/a.ts');

      const anchored: readonly TAnchoredOutcome[] = [
        {
          anchorPath: lexicalFile,
          outcome: createOutcome.unverified('unverified/unresolved-import', {
            element: 'src/a.ts',
            reason: 'missing',
          }),
          position: { column: 1, line: 1 },
        },
      ];
      session.save({
        baseDirectory: linkDirectory,
        byFile: new Map([
          [canonicalFile, []],
          [lexicalFile, anchored],
        ]),
        configPath: canonicalConfig,
        externalFiles: [],
        loadedFiles: [],
        overrideKey: '',
        treeOrigins: [linkDirectory],
      });

      const hit = session.lookup({
        configPath: lexicalConfig,
        filename: 'src/a.ts',
        sourceText: 'export const a = 1;\n',
        workingDirectory: realDirectory,
      });
      expect(hit).toEqual({ hit: true, outcomes: anchored });
    } finally {
      await fixture.rm();
    }
  });

  it('invalidates the memo when a tree file is added, modified, or removed and when cleared', async () => {
    const fixture = await createFixture(conformingTree);

    try {
      const configPath = nodePath.join(fixture.path, 'faf.config.ts');
      const filename = nodePath.join(
        fixture.path,
        'src/_utils/widget/index.ts'
      );
      const query = {
        configPath,
        filename,
        sourceText: "export { widget } from './widget.util.js';\n",
        workingDirectory: fixture.path,
      };
      const saveSnapshot = (): void => {
        session.save({
          baseDirectory: fixture.path,
          byFile: new Map(),
          configPath,
          externalFiles: [],
          loadedFiles: [],
          overrideKey: '',
          treeOrigins: [nodePath.join(fixture.path, 'src')],
        });
      };

      saveSnapshot();
      const extraFile = nodePath.join(
        fixture.path,
        'src/_utils/widget/extra.ts'
      );
      nodeFs.writeFileSync(extraFile, 'export const extra = 1;\n');
      expect(session.lookup(query).hit).toBe(false);

      saveSnapshot();
      nodeFs.writeFileSync(
        nodePath.join(fixture.path, 'src/_utils/widget/widget.util.ts'),
        'export const widget = 2;\n'
      );
      expect(session.lookup(query).hit).toBe(false);

      saveSnapshot();
      nodeFs.rmSync(extraFile);
      expect(session.lookup(query).hit).toBe(false);

      saveSnapshot();
      expect(session.lookup(query).hit).toBe(true);
      session.clear();
      expect(session.lookup(query).hit).toBe(false);
    } finally {
      await fixture.rm();
    }
  });
});
