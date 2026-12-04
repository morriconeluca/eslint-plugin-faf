import type { TDependencyGraph } from '../../../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { computeSccs } from '../../../../../../../../_acyclicity@shared/_utils/compute-sccs/index.js';

export function isExercisedInGraph(
  fragmentSet: ReadonlySet<string>,
  graph: TDependencyGraph,
  nodeToFragmentPath: ReadonlyMap<string, string>
): boolean {
  const nodeFragments: string[] = [];
  const nodeToIndex = new Map<string, number>();
  for (const [nodePath, fragmentPath] of nodeToFragmentPath) {
    if (!fragmentSet.has(fragmentPath)) {
      continue;
    }

    nodeToIndex.set(nodePath, nodeFragments.length);
    nodeFragments.push(fragmentPath);
  }
  const nodeCount = nodeFragments.length;
  const adjacency: number[][] = Array.from({ length: nodeCount }, () => []);
  for (const edge of graph.edgeMetadata) {
    const sourceIndex = nodeToIndex.get(edge.sourcePath);
    const sourceRow =
      sourceIndex === undefined ? undefined : adjacency[sourceIndex];
    const targetIndex = nodeToIndex.get(edge.destinationPath);
    if (sourceRow !== undefined && targetIndex !== undefined) {
      sourceRow.push(targetIndex);
    }
  }

  const collectComponentFragments = (
    component: readonly number[]
  ): ReadonlySet<string> => {
    const fragments = new Set<string>();
    for (const nodeIndex of component) {
      const fragmentPath = nodeFragments[nodeIndex];
      if (fragmentPath !== undefined) {
        fragments.add(fragmentPath);
      }
    }
    return fragments;
  };

  return computeSccs(nodeCount, adjacency).some(
    (component) =>
      collectComponentFragments(component).size === fragmentSet.size
  );
}
