import { describe, expect, it } from 'vitest';

import type { TFAFConfig } from '../../../../../../_src@shared/_types/faf-config.type.js';
import type { TInventoryItem } from '../../../../_conformity@shared/_types/verification-model.type.js';
import type { TReferenceContext } from '../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

import { validateStructuralReferences } from './validate-structural-references.util.js';

const itemOf = (
  id: number,
  path: string,
  parentId: null | number
): TInventoryItem => ({
  depth: parentId === null ? 0 : 1,
  id,
  isSymlink: false,
  kind: 'directory',
  parentId,
  path,
  preorderEnd: id,
  preorderStart: id,
  realPath: `/project/${path}`,
  treeOrigin: 'src',
});

describe('validateStructuralReferences', () => {
  it('validates common mimetic structures and local hierarchies and mimetic structures', () => {
    const items = [
      itemOf(0, 'src', null),
      itemOf(1, 'src/_domain', 0),
      itemOf(2, 'src/_ui', 0),
      itemOf(3, 'src/_apis', 0),
      itemOf(4, 'src/_routes', 0),
    ];
    const context: TReferenceContext = {
      aliasPrefixes: [],
      baseDirectory: '/project',
      enumeratedRootNodes: new Map(),
      inventory: {
        items,
        pathToId: new Map(items.map((item) => [item.path, item.id])),
        realPathToId: new Map(items.map((item) => [item.realPath, item.id])),
      },
      ownedOrigins: new Map([
        ['src', { localIndex: 0, originKind: 'root-layer' }],
      ]),
    };

    const validConfig: TFAFConfig = {
      faf: {
        common: {
          mimeticPathStructures: [{ paths: ['src/_apis'] }],
        },
        locals: [
          {
            horizontalHierarchies: [
              { hierarchy: [['_domain'], ['_ui']], path: 'src' },
            ],
            mimeticPathStructures: [{ paths: ['src/_routes'] }],
            rootLayers: ['src'],
          },
        ],
      },
    };
    expect(validateStructuralReferences(validConfig, context)).toEqual([]);

    const invalidConfig: TFAFConfig = {
      faf: {
        common: {
          mimeticPathStructures: [{ paths: ['src/_missing-common'] }],
        },
        locals: [
          {
            horizontalHierarchies: [
              { hierarchy: [['_domain'], ['_ui']], path: 'src/_missing-h' },
            ],
            mimeticPathStructures: [{ paths: ['src/_missing-local'] }],
            rootLayers: ['src'],
          },
        ],
      },
    };
    const outcomes = validateStructuralReferences(invalidConfig, context);
    expect(outcomes.map((outcome) => outcome.propertyPath)).toEqual([
      'faf.common.mimeticPathStructures[0].paths[0]',
      'faf.locals[0].horizontalHierarchies[0].path',
      'faf.locals[0].mimeticPathStructures[0].paths[0]',
    ]);

    const overriddenContext: TReferenceContext = {
      ...context,
      inventory: {
        items: [...items, itemOf(5, 'src/_types', 0)],
        pathToId: new Map([...context.inventory.pathToId, ['src/_types', 5]]),
        realPathToId: context.inventory.realPathToId,
      },
      treesByOrigin: new Map([
        [
          'src',
          {
            catalog: {
              categoryToRole: new Map([
                [
                  '_types',
                  {
                    allowMultipleSymbols: true,
                    category: '_types',
                    form: 'category-nodes',
                    implicitExtensions: [],
                    name: 'type',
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
            foreignDomains: [],
            foreignNodes: { families: [], individualPaths: [] },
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
    const overriddenOutcomes = validateStructuralReferences(
      {
        faf: {
          common: {
            mimeticPathStructures: [
              { paths: ['src/_types', 'src/_types'] },
              { paths: ['src/_apis'] },
            ],
          },
          locals: [
            {
              mimeticPathStructures: [{ paths: ['src/_routes'] }],
              rootLayers: ['src'],
            },
          ],
        },
      },
      overriddenContext
    );
    expect(
      overriddenOutcomes.map(
        (outcome) => `${outcome.propertyPath}|${outcome.constraint}`
      )
    ).toEqual([
      'faf.common.mimeticPathStructures[0].paths[1]|configuration/duplicate-mimetic-path',
      'faf.common.mimeticPathStructures[0].paths[0]|configuration/incompatible-mimetic-designation',
      'faf.common.mimeticPathStructures[1].paths[0]|configuration/incompatible-mimetic-designation',
    ]);

    const validOverriddenOutcomes = validateStructuralReferences(
      {
        faf: {
          common: {
            mimeticPathStructures: [{ paths: ['src/_apis'] }],
          },
          locals: [
            {
              mimeticPathStructures: [{ paths: ['src/_routes'] }],
              rootLayers: ['src'],
            },
          ],
        },
      },
      {
        ...overriddenContext,
        treesByOrigin: new Map([
          [
            'src',
            {
              catalog: {
                categoryToRole: new Map([
                  [
                    '_apis',
                    {
                      allowMultipleSymbols: false,
                      category: '_apis',
                      form: 'fragments',
                      implicitExtensions: [],
                      name: 'api',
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
              foreignDomains: [],
              foreignNodes: { families: [], individualPaths: [] },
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
      }
    );
    expect(validOverriddenOutcomes).toEqual([]);
  });
});
