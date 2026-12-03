import { describe, expect, it } from 'vitest';

import type { TEffectiveTree } from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { buildRootAuthorizationGraph } from './build-root-authorization-graph.util.js';

const makeTree = (
  originPath: string,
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
  originPath,
  publicRootNodes: [],
  rootFragments,
  treeDependencyPairs: [],
});

describe('buildRootAuthorizationGraph', () => {
  it('builds empty graph for empty trees', () => {
    const graph = buildRootAuthorizationGraph([]);
    expect(graph.fragmentCount).toBe(0);
    expect(graph.nodeCount).toBe(0);
    expect(graph.nodePaths).toEqual([]);
  });

  it('flattens nested subRootFragments and builds root node edges while skipping self and unknown targets', () => {
    const graph = buildRootAuthorizationGraph([
      makeTree('src', [
        {
          dependencyPairs: [
            { from: 'src/main.ts', to: 'src/a/main.ts' },
            { from: 'src/main.ts', to: 'src/a/main.ts' },
            { from: 'src/main.ts', to: 'src/main.ts' },
            { from: 'src/missing/main.ts', to: 'src/a/main.ts' },
            { from: 'src/main.ts', to: 'src/missing/main.ts' },
          ],
          path: 'src',
          rootNodes: [{ name: 'main.ts', rank: 0 }],
          subRootFragments: [
            {
              dependencyPairs: [{ from: 'src/a/main.ts', to: 'src/main.ts' }],
              path: 'src/a',
              rootNodes: [{ name: 'main.ts', rank: 0 }],
              subRootFragments: [],
            },
          ],
        },
      ]),
    ]);

    expect(graph.fragmentCount).toBe(2);
    expect(graph.fragmentPaths).toEqual(['src', 'src/a']);
    expect(graph.nodeCount).toBe(2);
    expect(graph.nodePaths).toEqual(['src/a/main.ts', 'src/main.ts']);
    expect(graph.adjacency).toEqual([[1], [0]]);
  });

  it('models intra-fragment descending rank edges so an acyclic cross-fragment DAG produces no cycles', () => {
    const graph = buildRootAuthorizationGraph([
      makeTree('src', [
        {
          dependencyPairs: [{ from: 'src/a/a-high.ts', to: 'src/b/b.ts' }],
          path: 'src/a',
          rootNodes: [
            { name: 'a-low.ts', rank: 0 },
            { name: 'a-high.ts', rank: 1 },
          ],
          subRootFragments: [],
        },
        {
          dependencyPairs: [{ from: 'src/b/b.ts', to: 'src/a/a-low.ts' }],
          path: 'src/b',
          rootNodes: [{ name: 'b.ts', rank: 0 }],
          subRootFragments: [],
        },
      ]),
    ]);

    expect(graph.nodePaths).toEqual([
      'src/a/a-high.ts',
      'src/a/a-low.ts',
      'src/b/b.ts',
    ]);
    expect(graph.adjacency).toEqual([[1, 2], [], [1]]);
  });

  it('handles dot-root fragments and normalizes ./ pair prefixes', () => {
    const graph = buildRootAuthorizationGraph([
      makeTree('.', [
        {
          dependencyPairs: [{ from: './entry.ts', to: 'sub/child.ts' }],
          path: '.',
          rootNodes: [{ name: 'entry.ts', rank: 0 }],
          subRootFragments: [
            {
              dependencyPairs: [{ from: 'sub/child.ts', to: './entry.ts' }],
              path: 'sub',
              rootNodes: [{ name: 'child.ts', rank: 0 }],
              subRootFragments: [],
            },
          ],
        },
      ]),
    ]);

    expect(graph.nodePaths).toEqual(['entry.ts', 'sub/child.ts']);
    expect(graph.adjacency).toEqual([[1], [0]]);
  });
});
