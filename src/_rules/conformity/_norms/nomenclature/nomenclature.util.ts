import nodePath from 'node:path';

import type {
  TEffectiveTree,
  TInventory,
  TItemClassification,
  TTaxonomyModel,
} from '../../_conformity@shared/_types/verification-model.type.js';

import { toPosixPath } from '../../../../_src@shared/_utils/to-posix-path/index.js';
import { KEBAB_CASE_PATTERN } from './nomenclature.constant.js';

const STANDARD_DOMAIN_KINDS = new Set([
  'category',
  'fragment',
  'layer',
  'sub-category',
]);

const LOGICAL_NODE_KINDS = new Set([
  'category-node',
  'fragment-node',
  'master-node',
  'sub-graph-node',
]);

const isValidMimeticPrefix = (
  prefix: string,
  taxonomy: TTaxonomyModel,
  catalog: TEffectiveTree['catalog']
): boolean => {
  const classification = taxonomy.byPath.get(prefix);
  const categoryName = prefix.slice(prefix.lastIndexOf('/') + 1);
  const role = catalog.categoryToRole.get(categoryName);
  return (
    classification?.domainKind === 'category' && role?.form === 'fragments'
  );
};

const isViolatingFractalBranchName = (
  directoryName: string,
  item: TInventory['items'][number],
  inventory: TInventory,
  baseDirectory: string
): boolean => {
  const parentPath = inventory.items[item.parentId ?? -1]?.path;
  const parentName =
    parentPath === '.'
      ? nodePath.posix.basename(toPosixPath(baseDirectory))
      : parentPath?.slice(parentPath.lastIndexOf('/') + 1);
  const scope = parentName?.replace(/^_/u, '');
  return directoryName !== `_${scope}@shared`;
};

export function isViolatingDomainName(
  classification: TItemClassification,
  inventory: TInventory,
  trees: readonly TEffectiveTree[],
  baseDirectory: string
): boolean {
  if (
    classification.entryKind !== 'directory' ||
    classification.domainKind === null ||
    classification.relationalQualifications.isPathFragment
  ) {
    return false;
  }

  const item = inventory.items[classification.itemId];
  const isOrigin = trees.some((tree) => tree.originPath === item?.path);
  if (item === undefined || isOrigin) {
    return false;
  }

  const directoryName = classification.path.slice(
    classification.path.lastIndexOf('/') + 1
  );

  const { domainKind } = classification;
  if (domainKind === 'fractal-branch') {
    return isViolatingFractalBranchName(
      directoryName,
      item,
      inventory,
      baseDirectory
    );
  }

  if (!STANDARD_DOMAIN_KINDS.has(domainKind)) {
    return false;
  }

  const isFragment = domainKind === 'fragment';
  const hasMatchingPrefix = isFragment !== directoryName.startsWith('_');
  const checkedSegment = directoryName.slice(Number(!isFragment));
  return !hasMatchingPrefix || !KEBAB_CASE_PATTERN.test(checkedSegment);
}

export function isViolatingPathFragmentName(
  identifier: string,
  lookupPath: string,
  effectiveTree: TEffectiveTree,
  taxonomy: TTaxonomyModel
): boolean {
  const isKebabCase = KEBAB_CASE_PATTERN.test(identifier);
  const matchingCandidates = effectiveTree.mimeticPathStructures.flatMap(
    (structure) =>
      structure.paths
        .filter(
          (prefix) =>
            isValidMimeticPrefix(prefix, taxonomy, effectiveTree.catalog) &&
            (lookupPath === prefix || lookupPath.startsWith(`${prefix}/`))
        )
        .map((prefix) => ({
          prefixLength: prefix.length,
          structure,
        }))
  );
  matchingCandidates.sort(
    (left, right) => right.prefixLength - left.prefixLength
  );
  const matchedStructure = matchingCandidates[0]?.structure;

  const actions = matchedStructure?.actions ?? [];
  if (actions.length === 0) {
    return !isKebabCase;
  }

  const matchingActions = actions.filter(
    (action) => identifier === action || identifier.startsWith(`${action}-`)
  );
  matchingActions.sort((left, right) => right.length - left.length);
  const longestAction = matchingActions[0];
  if (longestAction === undefined || identifier === longestAction) {
    return true;
  }

  const target = identifier.slice(longestAction.length + 1);
  return !KEBAB_CASE_PATTERN.test(target);
}

export function isViolatingPathFragmentOrNodeName(
  classification: TItemClassification,
  taxonomy: TTaxonomyModel,
  inventory: TInventory,
  trees: readonly TEffectiveTree[]
): boolean {
  const item = inventory.items[classification.itemId];
  const effectiveTree = trees.find(
    (candidateTree) => candidateTree.originPath === item?.treeOrigin
  );
  if (effectiveTree === undefined) {
    return false;
  }

  const { domainKind, entryKind, nodeKind, path } = classification;
  const entryName = path.slice(path.lastIndexOf('/') + 1);

  if (entryKind === 'directory') {
    const isPathFragment =
      domainKind === 'fragment' &&
      classification.relationalQualifications.isPathFragment;
    return (
      isPathFragment &&
      isViolatingPathFragmentName(entryName, path, effectiveTree, taxonomy)
    );
  }

  if (!LOGICAL_NODE_KINDS.has(nodeKind ?? '')) {
    return false;
  }

  const dotIndex = entryName.indexOf('.');
  const logicalNodeStem =
    dotIndex === -1 ? entryName : entryName.slice(0, dotIndex);
  const parent = taxonomy.byItemId.get(item?.parentId ?? -1);

  return parent?.relationalQualifications.isPathFragment === true
    ? isViolatingPathFragmentName(
        logicalNodeStem,
        parent.path,
        effectiveTree,
        taxonomy
      )
    : !KEBAB_CASE_PATTERN.test(logicalNodeStem);
}

export function isViolatingPathSubCategoryName(
  classification: TItemClassification
): boolean {
  if (classification.domainKind !== 'path-sub-category') {
    return false;
  }
  const directoryName = classification.path.slice(
    classification.path.lastIndexOf('/') + 1
  );
  if (directoryName.startsWith('_[') && directoryName.endsWith(']')) {
    return !KEBAB_CASE_PATTERN.test(directoryName.slice(2, -1));
  }
  const isStaticSegment =
    directoryName.startsWith('_') && !directoryName.startsWith('_[');
  return !isStaticSegment || !KEBAB_CASE_PATTERN.test(directoryName.slice(1));
}
