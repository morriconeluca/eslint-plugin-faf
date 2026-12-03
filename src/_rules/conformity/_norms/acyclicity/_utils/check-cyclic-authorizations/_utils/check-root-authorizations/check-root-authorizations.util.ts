import type {
  TAcyclicityOutcome,
  TUnverifiedOutcome,
} from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TVerificationModel } from '../../../../../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { compareOrdinal } from '../../../../../../_conformity@shared/_utils/compare-ordinal/index.js';
import { computeSccs } from '../../../../_acyclicity@shared/_utils/compute-sccs/index.js';
import { buildRootAuthorizationGraph } from './_utils/build-root-authorization-graph/index.js';
import { isRootCycleExercised } from './_utils/is-root-cycle-exercised/index.js';

export function checkRootAuthorizations(
  model: TVerificationModel,
  dependencyCycles: readonly TAcyclicityOutcome[]
): readonly TUnverifiedOutcome[] {
  const { adjacency, fragmentCount, nodeCount, nodePaths, nodeToFragmentPath } =
    buildRootAuthorizationGraph(model.basis.declarations.trees);
  if (fragmentCount < 2 || nodeCount < 2) {
    return [];
  }

  const collectSortedFragments = (
    component: readonly number[]
  ): readonly string[] => {
    const componentSet = new Set(component);
    const fragments = new Set<string>();
    for (const [nodeIndex, nodePath] of nodePaths.entries()) {
      const fragmentPath = componentSet.has(nodeIndex)
        ? nodeToFragmentPath.get(nodePath)
        : undefined;
      if (fragmentPath !== undefined) {
        fragments.add(fragmentPath);
      }
    }
    const sorted = [...fragments];
    sorted.sort(compareOrdinal);
    return sorted;
  };

  const cyclicSccs = computeSccs(nodeCount, adjacency).filter(
    (component) => component.length >= 2
  );
  const outcomes: TUnverifiedOutcome[] = [];
  const reportedElements = new Set<string>();

  for (const component of cyclicSccs) {
    const fragmentNames = collectSortedFragments(component);
    const [minPath = ''] = fragmentNames;
    const shouldReport =
      fragmentNames.length >= 2 &&
      !reportedElements.has(minPath) &&
      !isRootCycleExercised(
        fragmentNames,
        dependencyCycles,
        nodeToFragmentPath,
        model.graph
      );
    if (!shouldReport) {
      continue;
    }

    reportedElements.add(minPath);
    outcomes.push(
      createOutcome.unverified('unverified/cyclic-root-authorization', {
        element: minPath,
        reason: 'cyclic-root-authorization',
      })
    );
  }

  outcomes.sort((left, right) => compareOrdinal(left.element, right.element));
  return outcomes;
}
