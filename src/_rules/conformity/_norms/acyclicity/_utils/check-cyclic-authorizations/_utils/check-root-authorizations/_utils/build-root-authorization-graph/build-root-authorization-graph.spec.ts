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
          rootNodes: [
            { name: 'boot.ts', rank: 0 },
            { name: 'entry.ts', rank: 1 },
          ],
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

    expect(graph.nodePaths).toEqual(['boot.ts', 'entry.ts', 'sub/child.ts']);
    expect(graph.adjacency).toEqual([[], [0, 2], [1]]);
  });

  it('excludes equal-rank edges and intra-fragment dependency pairs', () => {
    const graph = buildRootAuthorizationGraph([
      makeTree('src', [
        {
          dependencyPairs: [
            { from: 'src/a-low.ts', to: 'src/a-high.ts' },
            { from: 'src/a-low.ts', to: 'src/a-low.ts' },
          ],
          path: 'src',
          rootNodes: [
            { name: 'a-high.ts', rank: 1 },
            { name: 'a-low.ts', rank: 0 },
            { name: 'a-peer.ts', rank: 0 },
          ],
          subRootFragments: [],
        },
      ]),
    ]);

    expect(graph.nodePaths).toEqual([
      'src/a-high.ts',
      'src/a-low.ts',
      'src/a-peer.ts',
    ]);
    expect(graph.adjacency).toEqual([[1, 2], [], []]);
  });

  it('sorts adjacency rows numerically when edges are added out of order across 10+ nodes', () => {
    const targetFragments = Array.from({ length: 11 }, (_, index) => ({
      dependencyPairs: [],
      path: `src/n${String(index).padStart(2, '0')}`,
      rootNodes: [{ name: 'mod.ts', rank: 0 }],
      subRootFragments: [],
    }));
    const graph = buildRootAuthorizationGraph([
      makeTree('src', [
        {
          dependencyPairs: [
            { from: 'src/entry.ts', to: 'src/n10/mod.ts' },
            { from: 'src/entry.ts', to: 'src/n02/mod.ts' },
            { from: 'src/entry.ts', to: 'src/n01/mod.ts' },
          ],
          path: 'src',
          rootNodes: [{ name: 'entry.ts', rank: 0 }],
          subRootFragments: targetFragments,
        },
      ]),
    ]);

    const entryIndex = graph.nodePaths.indexOf('src/entry.ts');
    const n01Index = graph.nodePaths.indexOf('src/n01/mod.ts');
    const n02Index = graph.nodePaths.indexOf('src/n02/mod.ts');
    const n10Index = graph.nodePaths.indexOf('src/n10/mod.ts');

    expect(entryIndex).toBe(0);
    expect(n01Index).toBe(2);
    expect(n02Index).toBe(3);
    expect(n10Index).toBe(11);
    expect(graph.adjacency[0]).toEqual([2, 3, 11]);
  });
});
