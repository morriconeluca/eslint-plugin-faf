import type { TAcyclicityOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';

export function isTreeCycleExercised(
  originNames: readonly string[],
  interTreeCycles: readonly TAcyclicityOutcome[],
  fileToTreeOrigin: ReadonlyMap<string, string>
): boolean {
  const originSet = new Set(originNames);
  const coveredOrigins = new Set<string>();

  const collectCycleTrees = (
    cycle: readonly (readonly string[])[]
  ): ReadonlySet<string> => {
    const cycleTrees = new Set<string>();
    const endpoints = cycle.flatMap((segment) => [segment[0], segment.at(-1)]);
    for (const endpoint of endpoints) {
      if (endpoint === undefined) {
        continue;
      }
      const origin = fileToTreeOrigin.get(endpoint);
      if (origin !== undefined && originSet.has(origin)) {
        cycleTrees.add(origin);
      }
    }
    return cycleTrees;
  };

  for (const outcome of interTreeCycles) {
    const cycleTrees = collectCycleTrees(outcome.cycle);
    if (cycleTrees.size < 2) {
      continue;
    }
    for (const tree of cycleTrees) {
      coveredOrigins.add(tree);
    }
  }

  return coveredOrigins.size === originSet.size;
}
