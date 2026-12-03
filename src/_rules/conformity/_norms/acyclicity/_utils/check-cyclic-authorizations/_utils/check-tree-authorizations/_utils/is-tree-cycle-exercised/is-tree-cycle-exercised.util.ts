import type { TAcyclicityOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';

export function isTreeCycleExercised(
  originNames: readonly string[],
  interTreeCycles: readonly TAcyclicityOutcome[],
  fileToTreeOrigin: ReadonlyMap<string, string>
): boolean {
  const originSet = new Set(originNames);
  const coveredOrigins = new Set<string>();

  for (const outcome of interTreeCycles) {
    const cycleTrees = new Set<string>();
    for (const segment of outcome.cycle) {
      for (const endpoint of [segment[0], segment.at(-1)]) {
        if (endpoint !== undefined) {
          const origin = fileToTreeOrigin.get(endpoint);
          if (origin !== undefined && originSet.has(origin)) {
            cycleTrees.add(origin);
          }
        }
      }
    }
    if (cycleTrees.size >= 2) {
      for (const tree of cycleTrees) {
        coveredOrigins.add(tree);
      }
    }
  }

  return coveredOrigins.size === originSet.size;
}
