import type { TDependencyOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TEdgeMetadata,
  TInventory,
  TInventoryItem,
  TTaxonomyModel,
} from '../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';
import { describeEdgeGeometry } from '../_norms@shared/_utils/describe-edge-geometry/index.js';

const resolveEnclosingFragment = (
  destinationPath: string,
  inventory: TInventory,
  taxonomy: TTaxonomyModel
): TInventoryItem | undefined => {
  const destinationId = inventory.pathToId.get(destinationPath);
  const destinationClassification =
    destinationId === undefined
      ? undefined
      : taxonomy.byItemId.get(destinationId);
  const isFragmentNode =
    destinationClassification?.nodeKind === 'master-node' ||
    destinationClassification?.nodeKind === 'fragment-node';
  if (!isFragmentNode || destinationId === undefined) {
    return undefined;
  }

  const destinationItem = inventory.items[destinationId];
  const parentItem =
    destinationItem === undefined || destinationItem.parentId === null
      ? undefined
      : inventory.items[destinationItem.parentId];
  return parentItem !== undefined &&
    taxonomy.byItemId.get(parentItem.id)?.domainKind === 'fragment'
    ? parentItem
    : undefined;
};

const isExemptInsideSource = (
  firstStepSource: null | TInventoryItem,
  taxonomy: TTaxonomyModel
): boolean => {
  if (firstStepSource === null || firstStepSource.kind === 'file') {
    return true;
  }
  const firstStepDomainKind = taxonomy.byItemId.get(
    firstStepSource.id
  )?.domainKind;
  return (
    firstStepDomainKind === 'category' ||
    firstStepDomainKind === 'fractal-branch'
  );
};

export function checkEdgeEncapsulation(
  edge: TEdgeMetadata,
  inventory: TInventory,
  taxonomy: TTaxonomyModel
): TDependencyOutcome | undefined {
  const parentItem = resolveEnclosingFragment(
    edge.destinationPath,
    inventory,
    taxonomy
  );
  if (parentItem === undefined) {
    return undefined;
  }

  const geometry = describeEdgeGeometry(
    edge.sourcePath,
    edge.destinationPath,
    inventory
  );
  if (!geometry.sameTree) {
    return undefined;
  }
  if (
    geometry.isSourceInside(parentItem) &&
    isExemptInsideSource(geometry.firstStepSource, taxonomy)
  ) {
    return undefined;
  }

  return createOutcome.edge('dependency/fragment-encapsulation', {
    from: edge.sourcePath,
    importIndex: edge.importIndex,
    position: edge.position,
    specifier: edge.specifier,
    to: edge.destinationPath,
  });
}
