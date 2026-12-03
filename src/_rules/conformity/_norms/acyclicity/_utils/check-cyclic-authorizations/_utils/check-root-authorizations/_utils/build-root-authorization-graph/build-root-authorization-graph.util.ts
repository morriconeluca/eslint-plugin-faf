import type {
  TEffectiveRootFragment,
  TEffectiveTree,
} from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TRootAuthorizationGraph } from './build-root-authorization-graph.type.js';

import { collectRootNodes } from './_utils/collect-root-nodes/index.js';

export function buildRootAuthorizationGraph(
  trees: readonly TEffectiveTree[]
): TRootAuthorizationGraph {
  const {
    allRootFragments,
    fragmentPaths,
    nodePaths,
    nodeToFragmentPath,
    nodeToIndex,
  } = collectRootNodes(trees);
  const nodeCount = nodePaths.length;
  const adjacency: number[][] = Array.from({ length: nodeCount }, () => []);
  const seenEdges = new Set<string>();

  const addEdge = (sourcePath: string, targetPath: string): void => {
    const sourceIndex = nodeToIndex.get(sourcePath);
    const targetIndex = nodeToIndex.get(targetPath);
    const edgeKey = `${sourceIndex ?? ''}\0${targetIndex ?? ''}`;
    if (
      sourceIndex === undefined ||
      targetIndex === undefined ||
      sourceIndex === targetIndex ||
      seenEdges.has(edgeKey)
    ) {
      return;
    }

    seenEdges.add(edgeKey);
    adjacency[sourceIndex]?.push(targetIndex);
  };

  const registerRankEdges = (rootFragment: TEffectiveRootFragment): void => {
    const prefix = rootFragment.path === '.' ? '' : `${rootFragment.path}/`;
    for (const sourceNode of rootFragment.rootNodes) {
      for (const targetNode of rootFragment.rootNodes) {
        if (sourceNode.rank > targetNode.rank) {
          addEdge(`${prefix}${sourceNode.name}`, `${prefix}${targetNode.name}`);
        }
      }
    }
  };

  const registerPairEdges = (rootFragment: TEffectiveRootFragment): void => {
    for (const pair of rootFragment.dependencyPairs) {
      const fromPath = pair.from.startsWith('./')
        ? pair.from.slice(2)
        : pair.from;
      const toPath = pair.to.startsWith('./') ? pair.to.slice(2) : pair.to;
      if (nodeToFragmentPath.get(fromPath) !== nodeToFragmentPath.get(toPath)) {
        addEdge(fromPath, toPath);
      }
    }
  };

  for (const rootFragment of allRootFragments) {
    registerRankEdges(rootFragment);
    registerPairEdges(rootFragment);
  }

  for (const row of adjacency) {
    row.sort((left, right) => left - right);
  }

  return {
    adjacency,
    allRootFragments,
    fragmentCount: fragmentPaths.length,
    fragmentPaths,
    nodeCount,
    nodePaths,
    nodeToFragmentPath,
  };
}
