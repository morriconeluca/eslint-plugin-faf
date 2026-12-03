import type { TVerificationModel } from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { computeSccs } from '../../../../../../_acyclicity@shared/_utils/compute-sccs/index.js';

export function isOriginSetPhysicallyCyclic(
  originNames: readonly string[],
  model: TVerificationModel,
  fileToTreeOrigin: ReadonlyMap<string, string>
): boolean {
  const originToLocalIndex = new Map<string, number>();
  for (const [index, origin] of originNames.entries()) {
    originToLocalIndex.set(origin, index);
  }
  const localCount = originNames.length;
  const localAdjacency: number[][] = Array.from(
    { length: localCount },
    () => []
  );

  const registerPhysicalEdge = (
    sourcePath: string,
    destinationPath: string
  ): void => {
    const sourceOrigin = fileToTreeOrigin.get(sourcePath);
    const targetOrigin = fileToTreeOrigin.get(destinationPath);
    const sourceIndex =
      sourceOrigin === undefined
        ? undefined
        : originToLocalIndex.get(sourceOrigin);
    const sourceRow =
      sourceIndex === undefined ? undefined : localAdjacency[sourceIndex];
    const targetIndex =
      targetOrigin === undefined
        ? undefined
        : originToLocalIndex.get(targetOrigin);
    if (sourceRow !== undefined && targetIndex !== undefined) {
      sourceRow.push(targetIndex);
    }
  };

  for (const edge of model.graph.edgeMetadata) {
    registerPhysicalEdge(edge.sourcePath, edge.destinationPath);
  }
  for (const crossing of model.crossings) {
    registerPhysicalEdge(crossing.sourcePath, crossing.destinationPath);
  }

  return computeSccs(localCount, localAdjacency).length === 1;
}
