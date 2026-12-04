import type {
  TAcyclicityOutcome,
  TUnverifiedOutcome,
} from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TVerificationModel } from '../../../../../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { computeSccs } from '../../../../_acyclicity@shared/_utils/compute-sccs/index.js';
import { buildTreeAuthorizationGraph } from './_utils/build-tree-authorization-graph/index.js';
import { isOriginSetPhysicallyCyclic } from './_utils/is-origin-set-physically-cyclic/index.js';
import { isTreeCycleExercised } from './_utils/is-tree-cycle-exercised/index.js';

export function checkTreeAuthorizations(
  model: TVerificationModel,
  interTreeCycles: readonly TAcyclicityOutcome[]
): readonly TUnverifiedOutcome[] {
  const { adjacency, sortedOrigins, treeCount } = buildTreeAuthorizationGraph(
    model.basis.declarations.trees
  );
  if (treeCount < 2) {
    return [];
  }

  const cyclicTreeSccs = computeSccs(treeCount, adjacency).filter(
    (component) => component.length >= 2
  );
  const fileToTreeOrigin = new Map<string, string>();
  const fileItems = model.basis.inventory.items.filter(
    (item) => item.kind === 'file' && item.treeOrigin !== null
  );
  for (const item of fileItems) {
    const nodeKind = model.taxonomy.byItemId.get(item.id)?.nodeKind;
    if (
      nodeKind !== null &&
      nodeKind !== 'foreign-node' &&
      item.treeOrigin !== null
    ) {
      fileToTreeOrigin.set(item.path, item.treeOrigin);
    }
  }

  const hasPhysicalEdges =
    model.graph.edgeMetadata.length > 0 || model.crossings.length > 0;
  const outcomes: TUnverifiedOutcome[] = [];

  for (const component of cyclicTreeSccs) {
    const originNames = sortedOrigins.filter((_, index) =>
      component.includes(index)
    );
    const isExercised = hasPhysicalEdges
      ? isOriginSetPhysicallyCyclic(originNames, model, fileToTreeOrigin)
      : isTreeCycleExercised(originNames, interTreeCycles, fileToTreeOrigin);
    if (isExercised) {
      continue;
    }

    const [minOrigin = ''] = originNames;
    outcomes.push(
      createOutcome.unverified('unverified/cyclic-tree-authorization', {
        element: minOrigin,
        reason: 'cyclic-tree-authorization',
      })
    );
  }

  return outcomes;
}
