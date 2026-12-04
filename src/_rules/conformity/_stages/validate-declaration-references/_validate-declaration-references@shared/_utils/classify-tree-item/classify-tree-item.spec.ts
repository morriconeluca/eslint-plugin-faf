import { describe, expect, it } from 'vitest';

import type {
  TEffectiveTree,
  TInventory,
  TInventoryItem,
} from '../../../../../_conformity@shared/_types/verification-model.type.js';

import { classifyTreeItem } from './classify-tree-item.util.js';

const treeOf = (overrides: Partial<TEffectiveTree> = {}): TEffectiveTree => ({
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
          rank: 1,
        },
      ],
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
      [
        '_utils',
        {
          allowMultipleSymbols: false,
          category: '_utils',
          form: 'fragments',
          implicitExtensions: [],
          name: 'util',
          rank: 2,
        },
      ],
    ]),
    extensionToRole: new Map(),
    roles: [],
    subGraphRoles: [],
    topRank: 3,
  },
  externalDependencyPairs: [],
  foreignDomains: ['src', 'src/_tooling'],
  foreignNodes: {
    families: [
      { paths: ['src/_other'], patterns: ['*.json'] },
      { paths: ['src/_missing', 'src/_docs'], patterns: ['*.txt', '*.md'] },
    ],
    individualPaths: ['src/README.txt'],
  },
  horizontalHierarchies: [],
  horizontalHierarchyModels: [],
  mimeticPathStructures: [{ actions: null, paths: ['src/_apis'] }],
  originKind: 'root-layer',
  originPath: 'src',
  publicRootNodes: [],
  rootFragments: [],
  treeDependencyPairs: [],
  ...overrides,
});

const itemOf = (
  id: number,
  path: string,
  kind: 'directory' | 'file',
  parentId: null | number,
  treeOrigin: null | string = 'src'
): TInventoryItem => ({
  depth: 0,
  id,
  isSymlink: false,
  kind,
  parentId,
  path,
  preorderEnd: id,
  preorderStart: id,
  realPath: path,
  treeOrigin,
});

describe('classifyTreeItem', () => {
  it('identifies mimetic category eligibility and authorized external sources across domains and nodes', () => {
    const items: readonly TInventoryItem[] = [
      itemOf(0, 'src', 'directory', null),
      itemOf(1, 'src/_apis', 'directory', 0),
      itemOf(2, 'src/_apis/_health', 'directory', 1),
      itemOf(3, 'src/_types', 'directory', 0),
      itemOf(4, 'src/_utils', 'directory', 0),
      itemOf(5, 'src/_utils/widget', 'directory', 4),
      itemOf(6, 'src/_utils/widget/index.ts', 'file', 5),
      itemOf(7, 'src/_utils/widget/widget.util.ts', 'file', 5),
      itemOf(8, 'src/_tooling', 'directory', 0),
      itemOf(9, 'src/_tooling/tool.ts', 'file', 8),
      itemOf(10, 'src/_docs/readme.md', 'file', 24),
      itemOf(11, 'src/README.txt', 'file', 0),
      itemOf(12, 'outside.ts', 'file', null, null),
      itemOf(13, 'src/_domain', 'directory', 0),
      itemOf(14, 'src/_domain/_sub', 'directory', 13),
      itemOf(15, 'src/_utils/_primitives', 'directory', 4),
      itemOf(16, 'src/_src@shared', 'directory', 0),
      itemOf(17, 'src/_other@shared', 'directory', 0),
      itemOf(18, 'src/_other@shared/orphan.ts', 'file', 17),
      itemOf(19, 'src/_tooling/nested', 'directory', 8),
      itemOf(20, 'src/_tooling/nested/tool.ts', 'file', 19),
      itemOf(21, 'src/mystery', 'directory', 0),
      itemOf(22, 'src/orphan-root-file.ts', 'file', null),
      itemOf(23, 'src/broken/child', 'directory', 99),
      itemOf(24, 'src/_docs', 'directory', 0),
      itemOf(25, 'src/_apis/_health/get-ping', 'directory', 2),
      itemOf(26, 'src/_apis/_health/get-ping/index.ts', 'file', 25),
      itemOf(27, 'src/_apis/_health/get-ping/get-ping.api.ts', 'file', 25),
      itemOf(28, 'src/_apis/_health/_sub', 'directory', 2),
      itemOf(29, 'src/_apis/_health/_sub/get-sub', 'directory', 28),
      itemOf(30, 'src/_apis/_health/_sub/get-sub/index.ts', 'file', 29),
      itemOf(31, 'src/_src@shared/_domain', 'directory', 16),
      itemOf(32, 'src/_src@shared/_domain/_utils', 'directory', 31),
      itemOf(33, 'src/_src@shared/_domain/_utils/fn', 'directory', 32),
      itemOf(34, 'src/_src@shared/_domain/_utils/fn/index.ts', 'file', 33),
      itemOf(35, 'src/_utils/_primitives/_compounds', 'directory', 15),
      itemOf(36, 'src/_utils/_primitives/_compounds/fn', 'directory', 35),
      itemOf(37, 'src/_utils/_primitives/_compounds/fn/index.ts', 'file', 36),
      itemOf(38, 'src/_domain/non-underscore', 'directory', 13),
      itemOf(39, 'src/mystery/nested', 'directory', 21),
      itemOf(40, 'src/_tooling-extra', 'directory', 0),
      itemOf(41, 'src/_tooling-extra/ok.ts', 'file', 40),
      itemOf(42, 'src/_types/_sub', 'directory', 3),
      itemOf(43, 'src/_types/_sub/item.type.ts', 'file', 42),
      itemOf(44, 'src/cycle-a', 'directory', 45),
      itemOf(45, 'src/cycle-b', 'directory', 44),
      itemOf(46, 'src/_docs/notes.ts', 'file', 24),
      itemOf(47, 'src/_types/file.ts', 'file', 3),
      itemOf(48, 'src/_types/index.ts', 'file', 3),
      itemOf(49, 'src/_docs-extra/readme.md', 'file', 0),
      itemOf(50, 'src/_domain/_sub/_utils', 'directory', 14),
      itemOf(51, 'src/_domain/_sub/_utils/fn', 'directory', 50),
      itemOf(52, 'src/_domain/_sub/_utils/fn/index.ts', 'file', 51),
    ];
    const tree = treeOf();
    const inventory: TInventory = {
      items,
      pathToId: new Map(items.map((item) => [item.path, item.id])),
      realPathToId: new Map(),
    };

    const classifyByIndex = (
      index: number,
      extraMimeticPaths?: ReadonlySet<string>
    ) => {
      const target = items[index];
      return target === undefined
        ? null
        : classifyTreeItem({
            baseDirectory: '/repo/my-app',
            extraMimeticPaths,
            inventory,
            item: target,
            tree,
          });
    };

    expect(classifyByIndex(1)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: true,
    });
    expect(classifyByIndex(2)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(3)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(6)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(7)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(8)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(9)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(10)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(11)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(12)).toBeNull();
    expect(classifyByIndex(14)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(15)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(16)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(17)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(18)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(19)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(20)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(21)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(22)).toBeNull();
    expect(classifyByIndex(23)).toBeNull();
    expect(classifyByIndex(26)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(27)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(28, new Set(['src/_apis']))).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(30)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(34)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(37)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(38)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(39)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(40)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(41)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(43)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(44)).toBeNull();
    expect(classifyByIndex(46)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(47)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(48)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(49)).toEqual({
      isAuthorizedExternalSource: true,
      isMimeticCategoryEligible: false,
    });
    expect(classifyByIndex(52)).toEqual({
      isAuthorizedExternalSource: false,
      isMimeticCategoryEligible: false,
    });
  });

  it('handles root-fragment origins, subRootFragments collisions, dot-origin branches, and dot-scope foreign families', () => {
    const items: readonly TInventoryItem[] = [
      itemOf(0, '.', 'directory', null, '.'),
      itemOf(1, 'main.ts', 'file', 0, '.'),
      itemOf(2, 'unenumerated.ts', 'file', 0, '.'),
      itemOf(3, 'app', 'directory', 0, '.'),
      itemOf(4, 'app/page.tsx', 'file', 3, '.'),
      itemOf(5, 'undeclared', 'directory', 0, '.'),
      itemOf(6, '_utils', 'directory', 0, '.'),
      itemOf(7, '_my-app@shared', 'directory', 0, '.'),
      itemOf(8, 'notes.md', 'file', 0, '.'),
      itemOf(9, '_apis', 'directory', 0, '.'),
      itemOf(10, '_apis/_apis@shared', 'directory', 9, '.'),
      itemOf(11, 'undeclared/nested', 'directory', 5, '.'),
      itemOf(12, 'app/unenumerated.ts', 'file', 3, '.'),
      itemOf(13, '_@shared', 'directory', 0, '.'),
      itemOf(14, '_foo@shared', 'directory', 0, '.'),
      itemOf(15, '_apis/_types', 'directory', 9, '.'),
      itemOf(16, '_apis/_types/get-x', 'directory', 15, '.'),
      itemOf(17, '_apis/_types/get-x/index.ts', 'file', 16, '.'),
      itemOf(18, '_my-app@shared/_domain', 'directory', 7, '.'),
      itemOf(19, '_my-app@shared/_domain/_utils', 'directory', 18, '.'),
      itemOf(20, '_my-app@shared/_domain/_utils/fn', 'directory', 19, '.'),
      itemOf(21, '_my-app@shared/_domain/_utils/fn/index.ts', 'file', 20, '.'),
    ];
    const tree = treeOf({
      foreignDomains: [],
      foreignNodes: {
        families: [{ paths: ['.'], patterns: ['*.md'] }],
        individualPaths: [],
      },
      mimeticPathStructures: [],
      originKind: 'root-fragment',
      originPath: '.',
      rootFragments: [
        {
          dependencyPairs: [],
          path: '.',
          rootNodes: [{ name: 'main.ts', rank: 0 }],
          subRootFragments: [
            {
              dependencyPairs: [],
              path: 'app',
              rootNodes: [{ name: 'page.tsx', rank: 0 }],
              subRootFragments: [],
            },
            {
              dependencyPairs: [],
              path: '_utils',
              rootNodes: [],
              subRootFragments: [],
            },
            {
              dependencyPairs: [],
              path: '_foo@shared',
              rootNodes: [],
              subRootFragments: [],
            },
          ],
        },
      ],
    });
    const inventory: TInventory = {
      items,
      pathToId: new Map(items.map((item) => [item.path, item.id])),
      realPathToId: new Map(),
    };

    const classifyByIndex = (
      index: number,
      baseDirectory = '/workspace/_my-app',
      extraMimeticPaths?: ReadonlySet<string>
    ) => {
      const target = items[index];
      return target === undefined
        ? null
        : classifyTreeItem({
            baseDirectory,
            extraMimeticPaths,
            inventory,
            item: target,
            tree,
          });
    };

    expect(classifyByIndex(1)?.isAuthorizedExternalSource).toBe(true);
    expect(classifyByIndex(2)?.isAuthorizedExternalSource).toBe(false);
    expect(classifyByIndex(3)?.isAuthorizedExternalSource).toBe(true);
    expect(classifyByIndex(4)?.isAuthorizedExternalSource).toBe(true);
    expect(classifyByIndex(5)?.isAuthorizedExternalSource).toBe(false);
    expect(classifyByIndex(6)?.isAuthorizedExternalSource).toBe(false);
    expect(classifyByIndex(7)?.isAuthorizedExternalSource).toBe(true);
    expect(classifyByIndex(8)?.isAuthorizedExternalSource).toBe(false);
    expect(classifyByIndex(10)?.isAuthorizedExternalSource).toBe(true);
    expect(classifyByIndex(11)?.isAuthorizedExternalSource).toBe(false);
    expect(classifyByIndex(12)?.isAuthorizedExternalSource).toBe(false);
    expect(classifyByIndex(13, '/')?.isAuthorizedExternalSource).toBe(false);
    expect(classifyByIndex(14)?.isAuthorizedExternalSource).toBe(false);
    expect(classifyByIndex(16)?.isAuthorizedExternalSource).toBe(false);
    expect(
      classifyByIndex(16, '/workspace/_my-app', new Set(['_apis']))
        ?.isAuthorizedExternalSource
    ).toBe(true);
    expect(
      classifyByIndex(17, '/workspace/_my-app', new Set(['_apis']))
        ?.isAuthorizedExternalSource
    ).toBe(false);
    expect(classifyByIndex(21)?.isAuthorizedExternalSource).toBe(false);
  });
});
