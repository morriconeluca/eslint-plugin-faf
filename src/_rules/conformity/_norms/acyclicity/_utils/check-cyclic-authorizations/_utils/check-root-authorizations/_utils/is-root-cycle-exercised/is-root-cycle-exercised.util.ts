import type { TAcyclicityOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TDependencyGraph } from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { isExercisedInGraph } from './_utils/is-exercised-in-graph/index.js';

export function isRootCycleExercised(
  fragmentNames: readonly string[],
  dependencyCycles: readonly TAcyclicityOutcome[],
  nodeToFragmentPath: ReadonlyMap<string, string>,
  graph?: TDependencyGraph
): boolean {
  const fragmentSet = new Set(fragmentNames);
  if (fragmentSet.size < 2) {
    return false;
  }
  if (graph !== undefined && graph.edgeMetadata.length > 0) {
    return isExercisedInGraph(fragmentSet, graph, nodeToFragmentPath);
  }

  const coveredFragments = new Set<string>();
  for (const outcome of dependencyCycles) {
    const cycleNodes = outcome.cycle[0] ?? [];
    const cycleFragments = new Set(
      cycleNodes
        .map((node) => nodeToFragmentPath.get(node))
        .filter(
          (fragment): fragment is string =>
            fragment !== undefined && fragmentSet.has(fragment)
        )
    );
    if (cycleFragments.size >= 2) {
      for (const fragment of cycleFragments) {
        coveredFragments.add(fragment);
      }
    }
  }
  return coveredFragments.size === fragmentSet.size;
}
