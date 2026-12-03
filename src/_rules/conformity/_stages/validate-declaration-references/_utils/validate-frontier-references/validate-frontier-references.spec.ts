import { describe, expect, it } from 'vitest';

import type { TFAFConfig } from '../../../../../../_src@shared/_types/faf-config.type.js';
import type { TInventoryItem } from '../../../../_conformity@shared/_types/verification-model.type.js';
import type { TReferenceContext } from '../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

import { validateFrontierReferences } from './validate-frontier-references.util.js';

const itemOf = (
  id: number,
  path: string,
  kind: 'directory' | 'file',
  treeOrigin: null | string
): TInventoryItem => ({
  depth: 1,
  id,
  isSymlink: false,
  kind,
  parentId: null,
  path,
  preorderEnd: id,
  preorderStart: id,
  realPath: `/project/${path}`,
  treeOrigin,
});

describe('validateFrontierReferences', () => {
  it('validates common and local frontier references and returns empty for valid declarations', () => {
    const items = [
      itemOf(0, 'app', 'directory', 'app'),
      itemOf(1, 'app/main.ts', 'file', 'app'),
      itemOf(2, 'lib', 'directory', 'lib'),
      itemOf(3, 'vendor/ext.ts', 'file', null),
    ];
    const context: TReferenceContext = {
      aliasPrefixes: [],
      baseDirectory: '/project',
      enumeratedRootNodes: new Map([
        ['app/main.ts', { rootFragmentPath: 'app', treeOrigin: 'app' }],
      ]),
      inventory: {
        items,
        pathToId: new Map(items.map((item) => [item.path, item.id])),
        realPathToId: new Map(items.map((item) => [item.realPath, item.id])),
      },
      ownedOrigins: new Map([
        ['app', { localIndex: 0, originKind: 'root-fragment' }],
        ['lib', { localIndex: 1, originKind: 'root-layer' }],
      ]),
    };

    const validConfig: TFAFConfig = {
      faf: {
        common: {
          externalDependencies: [
            { from: ['app/main.ts'], to: ['vendor/ext.ts'] },
          ],
          publicRootNodes: ['app/main.ts'],
          treeDependencies: [{ from: ['app'], to: ['lib'] }],
        },
        locals: [
          {
            externalDependencies: [
              { from: ['app/main.ts'], to: ['vendor/ext.ts'] },
            ],
            publicRootNodes: ['app/main.ts'],
            rootFragments: [{ path: 'app', rootNodes: [['main.ts']] }],
            treeDependencies: [{ from: ['app'], to: ['lib'] }],
          },
          {
            rootLayers: ['lib'],
          },
        ],
      },
    };

    expect(validateFrontierReferences(validConfig, context)).toEqual([]);
  });

  it('aggregates outcomes across common and local frontier sections with exact property paths', () => {
    const context: TReferenceContext = {
      aliasPrefixes: [],
      baseDirectory: '/project',
      enumeratedRootNodes: new Map(),
      inventory: { items: [], pathToId: new Map(), realPathToId: new Map() },
      ownedOrigins: new Map(),
    };

    const invalidConfig: TFAFConfig = {
      faf: {
        common: {
          externalDependencies: [{ from: ['c/a.ts'], to: ['c/b.ts'] }],
          publicRootNodes: ['c/main.ts'],
          treeDependencies: [{ from: ['c'], to: ['d'] }],
        },
        locals: [
          {
            externalDependencies: [{ from: ['l/a.ts'], to: ['l/b.ts'] }],
            publicRootNodes: ['l/main.ts'],
            rootFragments: [{ path: 'l', rootNodes: [['main.ts']] }],
            treeDependencies: [{ from: ['l'], to: ['m'] }],
          },
        ],
      },
    };

    const propertyPaths = validateFrontierReferences(
      invalidConfig,
      context
    ).map((outcome) => outcome.propertyPath);

    expect(propertyPaths).toEqual([
      'faf.common.publicRootNodes[0]',
      'faf.common.treeDependencies[0].from[0]',
      'faf.common.treeDependencies[0].to[0]',
      'faf.common.externalDependencies[0].from[0]',
      'faf.common.externalDependencies[0].to[0]',
      'faf.locals[0].publicRootNodes[0]',
      'faf.locals[0].treeDependencies[0].from[0]',
      'faf.locals[0].treeDependencies[0].to[0]',
      'faf.locals[0].externalDependencies[0].from[0]',
      'faf.locals[0].externalDependencies[0].to[0]',
    ]);
  });

  it('rejects publicRootNodes pointing to a Root Layer tree or external file across common and mixed locals', () => {
    const items = [
      itemOf(0, 'app', 'directory', 'app'),
      itemOf(1, 'app/main.ts', 'file', 'app'),
      itemOf(2, 'lib', 'directory', 'lib'),
      itemOf(3, 'lib/widget.util.ts', 'file', 'lib'),
      itemOf(4, 'README.md', 'file', null),
    ];
    const context: TReferenceContext = {
      aliasPrefixes: [],
      baseDirectory: '/project',
      enumeratedRootNodes: new Map([
        ['app/main.ts', { rootFragmentPath: 'app', treeOrigin: 'app' }],
      ]),
      inventory: {
        items,
        pathToId: new Map(items.map((item) => [item.path, item.id])),
        realPathToId: new Map(items.map((item) => [item.realPath, item.id])),
      },
      ownedOrigins: new Map([
        ['app', { localIndex: 0, originKind: 'root-fragment' }],
        ['lib', { localIndex: 0, originKind: 'root-layer' }],
      ]),
    };

    const config: TFAFConfig = {
      faf: {
        common: {
          publicRootNodes: ['lib/widget.util.ts', 'README.md'],
        },
        locals: [
          {
            publicRootNodes: ['lib/widget.util.ts', 'README.md'],
            rootFragments: [{ path: 'app', rootNodes: [['main.ts']] }],
            rootLayers: ['lib'],
          },
        ],
      },
    };

    expect(
      validateFrontierReferences(config, context).map(
        (outcome) => `${outcome.propertyPath}|${outcome.constraint}`
      )
    ).toEqual([
      'faf.common.publicRootNodes[0]|configuration/public-root-nodes-in-root-layer-tree',
      'faf.common.publicRootNodes[1]|configuration/reference-outside-trees',
      'faf.locals[0].publicRootNodes[0]|configuration/public-root-nodes-in-root-layer-tree',
      'faf.locals[0].publicRootNodes[1]|configuration/reference-outside-trees',
    ]);
  });

  it('validates overridden common.externalDependencies.from against access nodes, foreign nodes, and foreign domains', () => {
    const items: readonly TInventoryItem[] = [
      { ...itemOf(0, 'src', 'directory', 'src'), parentId: null },
      { ...itemOf(1, 'src/_utils', 'directory', 'src'), parentId: 0 },
      { ...itemOf(2, 'src/_utils/widget', 'directory', 'src'), parentId: 1 },
      {
        ...itemOf(3, 'src/_utils/widget/index.ts', 'file', 'src'),
        parentId: 2,
      },
      {
        ...itemOf(4, 'src/_utils/widget/widget.util.ts', 'file', 'src'),
        parentId: 2,
      },
      { ...itemOf(5, 'src/_tooling', 'directory', 'src'), parentId: 0 },
      { ...itemOf(6, 'src/README.md', 'file', 'src'), parentId: 0 },
      { ...itemOf(7, 'legacy/ext.ts', 'file', null), parentId: null },
    ];
    const overriddenContext: TReferenceContext = {
      aliasPrefixes: [],
      baseDirectory: '/project',
      enumeratedRootNodes: new Map(),
      inventory: {
        items,
        pathToId: new Map(items.map((item) => [item.path, item.id])),
        realPathToId: new Map(),
      },
      ownedOrigins: new Map([
        ['src', { localIndex: 0, originKind: 'root-layer' }],
      ]),
      treesByOrigin: new Map([
        [
          'src',
          {
            catalog: {
              categoryToRole: new Map([
                [
                  '_utils',
                  {
                    allowMultipleSymbols: false,
                    category: '_utils',
                    form: 'fragments',
                    implicitExtensions: [],
                    name: 'util',
                    rank: 0,
                  },
                ],
              ]),
              extensionToRole: new Map(),
              roles: [],
              subGraphRoles: [],
              topRank: 1,
            },
            externalDependencyPairs: [],
            foreignDomains: ['src/_tooling'],
            foreignNodes: { families: [], individualPaths: ['src/README.md'] },
            horizontalHierarchies: [],
            horizontalHierarchyModels: [],
            mimeticPathStructures: [],
            originKind: 'root-layer',
            originPath: 'src',
            publicRootNodes: [],
            rootFragments: [],
            treeDependencyPairs: [],
          },
        ],
      ]),
    };

    const config: TFAFConfig = {
      faf: {
        common: {
          externalDependencies: [
            {
              from: [
                'src/_utils/widget/index.ts',
                'src/_tooling',
                'src/README.md',
              ],
              to: ['legacy/ext.ts'],
            },
          ],
        },
        locals: [
          {
            externalDependencies: [
              {
                from: ['src/_utils/widget/widget.util.ts'],
                to: ['legacy/ext.ts'],
              },
            ],
            rootLayers: ['src'],
          },
        ],
      },
    };

    expect(
      validateFrontierReferences(config, overriddenContext).map(
        (outcome) =>
          `${outcome.propertyPath}|${outcome.constraint}|${outcome.element}`
      )
    ).toEqual([
      'faf.common.externalDependencies[0].from[0]|configuration/invalid-external-dependency-source|src/_utils/widget/index.ts',
      'faf.common.externalDependencies[0].from[1]|configuration/invalid-external-dependency-source|src/_tooling',
      'faf.common.externalDependencies[0].from[2]|configuration/invalid-external-dependency-source|src/README.md',
    ]);
  });
});
