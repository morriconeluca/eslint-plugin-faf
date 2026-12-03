import { describe, expect, it } from 'vitest';

import type { TEffectiveTree } from '../../../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { collectRootNodes } from './collect-root-nodes.util.js';

const makeTree = (
  rootFragments: TEffectiveTree['rootFragments']
): TEffectiveTree => ({
  catalog: {
    categoryToRole: new Map(),
    extensionToRole: new Map(),
    roles: [],
    subGraphRoles: [],
    topRank: 0,
  },
  externalDependencyPairs: [],
  foreignDomains: [],
  foreignNodes: { families: [], individualPaths: [] },
  horizontalHierarchies: [],
  horizontalHierarchyModels: [],
  mimeticPathStructures: [],
  originKind: 'root-fragment',
  originPath: 'src',
  publicRootNodes: [],
  rootFragments,
  treeDependencyPairs: [],
});

describe('collectRootNodes', () => {
  it('collects nested root fragments and sorts fragment and node paths', () => {
    const result = collectRootNodes([
      makeTree([
        {
          dependencyPairs: [],
          path: '.',
          rootNodes: [{ name: 'root.ts', rank: 0 }],
          subRootFragments: [
            {
              dependencyPairs: [],
              path: 'src/b',
              rootNodes: [{ name: 'b.ts', rank: 0 }],
              subRootFragments: [],
            },
            {
              dependencyPairs: [],
              path: 'src/a',
              rootNodes: [
                { name: 'low.ts', rank: 0 },
                { name: 'high.ts', rank: 1 },
              ],
              subRootFragments: [],
            },
          ],
        },
      ]),
    ]);

    expect(result.fragmentPaths).toEqual(['.', 'src/a', 'src/b']);
    expect(result.nodePaths).toEqual([
      'root.ts',
      'src/a/high.ts',
      'src/a/low.ts',
      'src/b/b.ts',
    ]);
    expect(result.nodeToIndex.get('src/a/high.ts')).toBe(1);
    expect(result.nodeToFragmentPath.get('root.ts')).toBe('.');

    const duplicateResult = collectRootNodes([
      makeTree([
        {
          dependencyPairs: [],
          path: 'src',
          rootNodes: [
            { name: 'main.ts', rank: 0 },
            { name: 'main.ts', rank: 1 },
          ],
          subRootFragments: [],
        },
      ]),
    ]);
    expect(duplicateResult.nodePaths).toEqual(['src/main.ts']);
  });
});
