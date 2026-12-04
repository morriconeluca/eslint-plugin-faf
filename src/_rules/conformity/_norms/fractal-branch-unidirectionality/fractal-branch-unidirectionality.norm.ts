import type { TOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';
import type { TVerificationModel } from '../../_conformity@shared/_types/verification-model.type.js';

import { findBranchViolationPaths } from './_utils/find-branch-violation-paths/index.js';
import {
  buildBranchUnidirectionalityOutcome,
  canStartFromBranchEdge,
  collectBranchCandidateSources,
  compareBranchOutcomes,
  getFractalBranchViolationScope,
} from './fractal-branch-unidirectionality.util.js';

export function verifyFractalBranchUnidirectionality(
  model: TVerificationModel
): readonly TOutcome[] {
  const {
    basis: { inventory },
    graph,
    taxonomy,
  } = model;

  const candidateSources = collectBranchCandidateSources(
    graph,
    inventory,
    taxonomy
  );
  const violations = findBranchViolationPaths({
    candidateSources,
    canExpandStartEdge: (sourcePath, destinationPath) =>
      canStartFromBranchEdge(sourcePath, destinationPath, inventory, taxonomy),
    getViolationScope: (sourcePath, destinationPath) =>
      getFractalBranchViolationScope(
        sourcePath,
        destinationPath,
        inventory,
        taxonomy
      ),
    graph,
    isTraversable: (path) =>
      taxonomy.byPath.get(path)?.nodeKind !== 'foreign-node',
  });

  const outcomes = violations.map((violation) =>
    buildBranchUnidirectionalityOutcome(violation)
  );
  outcomes.sort(compareBranchOutcomes);
  return outcomes;
}
