import type { TEffectivePathAlias } from '../../../../../../_conformity@shared/_types/verification-model.type.js';
import type {
  TCandidateMatch,
  TMatchedPathAlias,
} from './match-path-alias.type.js';

export function matchPathAlias(
  specifier: string,
  aliases: readonly TEffectivePathAlias[]
): null | TMatchedPathAlias {
  let bestMatch: null | TCandidateMatch = null;

  for (const alias of aliases) {
    const isExactAllowed = alias.hasWildcard !== true;
    const isPrefixAllowed = alias.hasWildcard !== false;
    const isExactMatch = isExactAllowed && specifier === alias.prefix;
    const isPrefixMatch =
      isPrefixAllowed && specifier.startsWith(`${alias.prefix}/`);

    if (!isExactMatch && !isPrefixMatch) {
      continue;
    }

    const currentSuffix = isExactMatch
      ? ''
      : specifier.slice(alias.prefix.length + 1);

    const isLongerThanBest =
      bestMatch === null || alias.prefix.length > bestMatch.alias.prefix.length;

    if (isLongerThanBest) {
      bestMatch = {
        alias,
        suffix: currentSuffix,
      };
    }
  }

  if (bestMatch === null) {
    return null;
  }

  const matchedSuffix = bestMatch.suffix;
  const resolvedTargets = bestMatch.alias.targets.map((target) => {
    if (matchedSuffix === '') {
      return target;
    }
    if (target === '' || target === '.') {
      return matchedSuffix;
    }
    const cleanTarget = target.endsWith('/') ? target.slice(0, -1) : target;
    return `${cleanTarget}/${matchedSuffix}`;
  });

  return {
    alias: bestMatch.alias,
    suffix: bestMatch.suffix,
    targets: resolvedTargets,
  };
}
