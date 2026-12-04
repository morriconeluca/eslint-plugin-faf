import type { TDependencyOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TEdgeMetadata,
  TEffectivePathAlias,
  TInventory,
  TTaxonomyModel,
} from '../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';

const stripSpecifierSuffix = (specifier: string): string => {
  const queryIndex = specifier.indexOf('?');
  const fragmentIndex = specifier.indexOf('#', 1);
  if (queryIndex === -1 && fragmentIndex === -1) {
    return specifier;
  }
  if (queryIndex === -1) {
    return specifier.slice(0, fragmentIndex);
  }
  if (fragmentIndex === -1) {
    return specifier.slice(0, queryIndex);
  }
  return specifier.slice(0, Math.min(queryIndex, fragmentIndex));
};

const findMatchedAlias = (
  aliases: readonly TEffectivePathAlias[],
  aliasUsed: string,
  specifier: string
): TEffectivePathAlias | undefined => {
  const prefixMatches = aliases.filter((alias) => alias.prefix === aliasUsed);
  if (prefixMatches.length === 0) {
    return undefined;
  }
  const cleanSpecifier = stripSpecifierSuffix(specifier);
  if (cleanSpecifier === aliasUsed) {
    return (
      prefixMatches.find((alias) => alias.hasWildcard !== true) ??
      prefixMatches[0]
    );
  }
  if (cleanSpecifier.startsWith(`${aliasUsed}/`)) {
    return (
      prefixMatches.find((alias) => alias.hasWildcard !== false) ??
      prefixMatches[0]
    );
  }
  return prefixMatches[0];
};

export function checkEdgeAliasAnchoring(
  edge: TEdgeMetadata,
  inventory: TInventory,
  taxonomy: TTaxonomyModel,
  aliases: readonly TEffectivePathAlias[]
): TDependencyOutcome | undefined {
  if (edge.aliasUsed === null) {
    return undefined;
  }

  const sourceId = inventory.pathToId.get(edge.sourcePath);
  const destinationId = inventory.pathToId.get(edge.destinationPath);
  const sourceItem =
    sourceId === undefined ? undefined : inventory.items[sourceId];
  const destinationItem =
    destinationId === undefined ? undefined : inventory.items[destinationId];

  const sourceOrigin = sourceItem?.treeOrigin ?? null;
  if (sourceOrigin === null || sourceOrigin !== destinationItem?.treeOrigin) {
    return undefined;
  }

  const matchedAlias = findMatchedAlias(
    aliases,
    edge.aliasUsed,
    edge.specifier
  );
  const baseAlternatives = matchedAlias?.targets ?? edge.aliasAlternatives;

  const isAnchored =
    baseAlternatives.length > 0 &&
    baseAlternatives.every((basePath) => {
      const baseId = inventory.pathToId.get(basePath);
      const baseItem =
        baseId === undefined ? undefined : inventory.items[baseId];
      if (baseItem === undefined || baseItem.treeOrigin !== sourceOrigin) {
        return false;
      }
      const classification =
        taxonomy.byItemId.get(baseItem.id) ?? taxonomy.byPath.get(basePath);
      return classification?.domainKind === 'fractal-branch';
    });

  if (isAnchored) {
    return undefined;
  }

  return createOutcome.edge('dependency/path-alias-anchoring', {
    from: edge.sourcePath,
    importIndex: edge.importIndex,
    position: edge.position,
    specifier: edge.specifier,
    to: edge.destinationPath,
  });
}
