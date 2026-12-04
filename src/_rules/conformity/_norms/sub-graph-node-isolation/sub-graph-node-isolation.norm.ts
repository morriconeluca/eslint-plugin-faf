import type {
  TDependencyOutcome,
  TOutcome,
} from '../../../../_src@shared/_utils/create-outcome/index.js';
import type { TVerificationModel } from '../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';
import { compareEdgeOutcomes } from '../_norms@shared/_utils/compare-edge-outcomes/index.js';

export function verifySubGraphNodeIsolation(
  model: TVerificationModel
): readonly TOutcome[] {
  const { inventory } = model.basis;
  const { taxonomy } = model;
  const treeByOrigin = new Map(
    model.basis.declarations.trees.map((tree) => [tree.originPath, tree])
  );

  const isIsolatedSubGraphTarget = (path: string): boolean => {
    const itemId = inventory.pathToId.get(path);
    if (itemId === undefined) {
      return false;
    }
    const item = inventory.items[itemId];
    const classification = taxonomy.byItemId.get(itemId);
    if (classification === undefined) {
      return false;
    }
    if (classification.nodeKind === 'sub-graph-node') {
      return true;
    }
    if (
      classification.nodeKind === 'foreign-node' ||
      classification.role.kind !== 'explicit' ||
      classification.role.roleName === null
    ) {
      return false;
    }
    const treeOrigin = item?.treeOrigin;
    const tree =
      typeof treeOrigin === 'string' ? treeByOrigin.get(treeOrigin) : undefined;
    return (
      tree !== undefined &&
      tree.catalog.subGraphRoles.includes(classification.role.roleName)
    );
  };

  const isTreeLogicalNode = (path: string): boolean => {
    const itemId = inventory.pathToId.get(path);
    if (itemId === undefined) {
      return false;
    }
    const item = inventory.items[itemId];
    const classification = taxonomy.byItemId.get(itemId);
    const isInTree = item !== undefined && item.treeOrigin !== null;
    const isLogicalKind =
      classification !== undefined &&
      classification.nodeKind !== null &&
      classification.nodeKind !== 'foreign-node';
    return isInTree && isLogicalKind;
  };

  const outcomes: TDependencyOutcome[] = [];

  for (const edge of model.graph.edgeMetadata) {
    if (
      isIsolatedSubGraphTarget(edge.destinationPath) &&
      isTreeLogicalNode(edge.sourcePath)
    ) {
      outcomes.push(
        createOutcome.edge('dependency/sub-graph-node-isolation', {
          from: edge.sourcePath,
          importIndex: edge.importIndex,
          position: edge.position,
          specifier: edge.specifier,
          to: edge.destinationPath,
        })
      );
    }
  }

  outcomes.sort(compareEdgeOutcomes);
  return outcomes;
}
