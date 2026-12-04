import type {
  TCandidatePath,
  TFindReEntryPathsInput,
  TPriorityQueue,
  TReEntryMatch,
  TSearchContext,
  TSearchState,
} from './find-re-entry-paths.type.js';

import { isBetterRankedPath } from './_utils/is-better-ranked-path/index.js';

export function findReEntryPaths(
  input: TFindReEntryPathsInput
): readonly TReEntryMatch[] {
  const { candidateSources, isTargetTree, transitionsBySource } = input;

  const applyStep = (
    step: TSearchState,
    queue: TPriorityQueue,
    recordCandidate: TSearchContext['recordCandidate']
  ): void => {
    if (isTargetTree(step.current)) {
      if (step.hasExternal) {
        recordCandidate(step.current, {
          chain: step.chain,
          destination: step.current,
          distance: step.distance,
          importIndex: step.importIndex,
          position: step.position,
          specifier: step.specifier,
        });
      }
      return;
    }
    queue.push(step);
  };

  const drainSearchQueue = (context: TSearchContext): void => {
    const bestExternalState = new Map<string, TSearchState>();
    const bestNonExternalState = new Map<string, TSearchState>();

    const isStateDominated = (state: TSearchState): boolean => {
      const bestMap = state.hasExternal
        ? bestExternalState
        : bestNonExternalState;
      const previousState = bestMap.get(state.current);
      if (
        previousState !== undefined &&
        !isBetterRankedPath(state, previousState)
      ) {
        return true;
      }
      bestMap.set(state.current, state);
      return false;
    };

    let state = context.queue.pop();
    while (state !== undefined) {
      if (!isStateDominated(state)) {
        const transitions = transitionsBySource.get(state.current) ?? [];
        for (const transition of transitions) {
          applyStep(
            {
              chain: [...state.chain, ...transition.chain.slice(1)],
              current: transition.destinationPath,
              distance: state.distance + transition.weight,
              hasExternal: state.hasExternal || transition.hasExternal,
              importIndex: state.importIndex,
              position: state.position,
              specifier: state.specifier,
            },
            context.queue,
            context.recordCandidate
          );
        }
      }
      state = context.queue.pop();
    }
  };

  const exploreSourceNode = (sourcePath: string): readonly TCandidatePath[] => {
    const winningCandidates = new Map<string, TCandidatePath>();
    const states: TSearchState[] = [];

    const recordCandidate = (
      destinationPath: string,
      candidate: TCandidatePath
    ): void => {
      const existing = winningCandidates.get(destinationPath);
      if (existing === undefined || isBetterRankedPath(candidate, existing)) {
        winningCandidates.set(destinationPath, candidate);
      }
    };

    const queue: TPriorityQueue = {
      pop: (): TSearchState | undefined => {
        let bestIndex = 0;
        for (let index = 1; index < states.length; index += 1) {
          const current = states[index];
          const best = states[bestIndex];
          if (
            current !== undefined &&
            best !== undefined &&
            isBetterRankedPath(current, best)
          ) {
            bestIndex = index;
          }
        }
        const [selected] = states.splice(bestIndex, 1);
        return selected;
      },
      push: (state: TSearchState): void => {
        states.push(state);
      },
    };

    const initialTransitions = transitionsBySource.get(sourcePath) ?? [];
    for (const transition of initialTransitions) {
      applyStep(
        {
          chain: transition.chain,
          current: transition.destinationPath,
          distance: transition.weight,
          hasExternal: transition.hasExternal,
          importIndex: transition.importIndex,
          position: transition.position,
          specifier: transition.specifier,
        },
        queue,
        recordCandidate
      );
    }

    drainSearchQueue({
      isTargetTree,
      queue,
      recordCandidate,
      transitionsBySource,
    });

    const candidates: TCandidatePath[] = [];
    winningCandidates.forEach((candidate) => {
      candidates.push(candidate);
    });
    return candidates;
  };

  const matches: TReEntryMatch[] = [];
  for (const sourcePath of candidateSources) {
    for (const candidate of exploreSourceNode(sourcePath)) {
      matches.push({ candidate, sourcePath });
    }
  }
  return matches;
}
