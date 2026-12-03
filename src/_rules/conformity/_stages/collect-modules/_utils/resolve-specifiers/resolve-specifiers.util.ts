import nodeFs from 'node:fs';
import nodePath from 'node:path';
import { ResolverFactory } from 'oxc-resolver';

import type {
  TEffectivePathAlias,
  TImportResolution,
  TModuleImport,
} from '../../../../_conformity@shared/_types/verification-model.type.js';
import type { TSpecifierResolver } from '../../_collect-modules@shared/_types/collect-modules.type.js';
import type { TCachedResolution } from './resolve-specifiers.type.js';

import { toPosixPath } from '../../../../../../_src@shared/_utils/to-posix-path/index.js';
import { assertInvariant } from '../../../../_conformity@shared/_utils/assert-invariant/index.js';
import { canonicalizeDirectory } from '../../_collect-modules@shared/_utils/canonicalize-directory/index.js';
import {
  CSS_NON_BARE_PREFIXES,
  DISCORDANCE_REASON,
  NODE_MODULES_MARKER,
  NON_LITERAL_DYNAMIC_IMPORT_REASON,
  RELATIVE_OR_ABSOLUTE_PREFIXES,
  RESOLVER_OPTIONS,
} from './_resolve-specifiers@shared/_constants/resolve-specifiers.constant.js';
import { classifyResolutionTarget } from './_utils/classify-resolution-target/index.js';
import { matchPathAlias } from './_utils/match-path-alias/index.js';
import { stripQueryAndFragment } from './_utils/strip-query-and-fragment/index.js';

export function resolveSpecifiers(
  baseDirectory: string,
  aliases: readonly TEffectivePathAlias[]
): TSpecifierResolver {
  const resolvedBase = nodePath.resolve(baseDirectory);
  const canonicalBase = toPosixPath(canonicalizeDirectory(baseDirectory));

  const tsconfigCandidate = nodePath.join(resolvedBase, 'tsconfig.json');
  let hasTsconfig = false;
  try {
    hasTsconfig = nodeFs.statSync(tsconfigCandidate).isFile();
  } catch {
    hasTsconfig = false;
  }
  const tsconfig = hasTsconfig
    ? { configFile: tsconfigCandidate, references: 'auto' as const }
    : undefined;

  const resolver = new ResolverFactory({
    ...RESOLVER_OPTIONS,
    tsconfig,
  });

  const noTsconfigResolver = hasTsconfig
    ? new ResolverFactory(RESOLVER_OPTIONS)
    : null;

  const resolutionCache = new Map<string, TCachedResolution>();
  const RELATIVE_SPECIFIER_DOTS = new Set(['.', '..']);

  const isCandidateForDiscordanceCheck = (
    cleanSpecifier: string,
    aliasUsed: null | string,
    isBuiltin: boolean,
    resolvedPath: string | undefined
  ): boolean => {
    const isContextEligible = hasTsconfig && aliasUsed === null;
    const isNonRelative = !cleanSpecifier.startsWith('.');
    const isLocal = !isBuiltin && resolvedPath !== undefined;
    const isOutsideNodeModules =
      resolvedPath !== undefined &&
      !toPosixPath(resolvedPath).includes(NODE_MODULES_MARKER);

    return (
      isContextEligible && isNonRelative && isLocal && isOutsideNodeModules
    );
  };

  const acquireCanonicalResult = (
    rawResult: ReturnType<typeof resolver.sync>
  ) => {
    if (rawResult.path === undefined) {
      return rawResult;
    }
    const cleanPath = stripQueryAndFragment(rawResult.path);
    let canonicalPath: string;
    try {
      canonicalPath = nodeFs.realpathSync(cleanPath);
    } catch {
      canonicalPath = cleanPath;
    }
    return {
      ...rawResult,
      path: canonicalPath,
    };
  };

  const resolveWithoutTsconfig = (
    directory: string,
    specifier: string
  ): null | string => {
    if (noTsconfigResolver === null) {
      return null;
    }
    try {
      const result = noTsconfigResolver.sync(directory, specifier);
      return acquireCanonicalResult(result).path ?? null;
    } catch {
      return null;
    }
  };

  const syncWithTsconfigFallback = (directory: string, specifier: string) => {
    const primary = resolver.sync(directory, specifier);
    const hasMissingResult =
      primary.path === undefined && primary.builtin === undefined;
    const isRelative =
      RELATIVE_SPECIFIER_DOTS.has(specifier) ||
      specifier.startsWith('./') ||
      specifier.startsWith('../');
    const isTsconfigError =
      primary.error !== undefined &&
      (primary.error.startsWith('Failed to load tsconfig') ||
        primary.error.startsWith('Tsconfig '));
    const shouldFallback =
      noTsconfigResolver !== null &&
      hasMissingResult &&
      isRelative &&
      isTsconfigError;

    return shouldFallback
      ? noTsconfigResolver.sync(directory, specifier)
      : primary;
  };

  const resolveWithFallback = (
    directory: string,
    specifier: string,
    isBareStyleSpecifier: boolean
  ) => {
    if (!isBareStyleSpecifier) {
      return {
        effectiveSpecifier: specifier,
        result: syncWithTsconfigFallback(directory, specifier),
      };
    }

    const relativeSpecifier = `./${specifier}`;
    const relativeResult = syncWithTsconfigFallback(
      directory,
      relativeSpecifier
    );
    if (relativeResult.path !== undefined) {
      return {
        effectiveSpecifier: relativeSpecifier,
        result: relativeResult,
      };
    }

    return {
      effectiveSpecifier: specifier,
      result: syncWithTsconfigFallback(directory, specifier),
    };
  };

  const tryStandaloneCommonAliasFallback = (
    directory: string,
    matchedAlias: ReturnType<typeof matchPathAlias>,
    currentResult: ReturnType<typeof resolver.sync>
  ): ReturnType<typeof resolver.sync> => {
    const hasNoPrimaryTarget =
      currentResult.path === undefined && currentResult.builtin === undefined;
    const isCommonSubpathMatch =
      matchedAlias !== null &&
      matchedAlias.suffix !== '' &&
      matchedAlias.alias.source === 'common.aliases';
    if (!hasNoPrimaryTarget || !isCommonSubpathMatch) {
      return currentResult;
    }

    const firstTarget = matchedAlias.targets[0];
    if (firstTarget === undefined) {
      return currentResult;
    }

    const substitutedPath = nodePath.resolve(resolvedBase, firstTarget);
    const fallbackResolver = noTsconfigResolver ?? resolver;
    const substitutedResult = fallbackResolver.sync(directory, substitutedPath);
    return substitutedResult.path === undefined
      ? currentResult
      : acquireCanonicalResult(substitutedResult);
  };

  const resolveSingle = (
    directory: string,
    specifier: string,
    isBareStyleSpecifier: boolean
  ): TCachedResolution => {
    let acquiredResolveResult;
    let matchedAlias: ReturnType<typeof matchPathAlias>;
    let effectiveSpecifier: string;
    let effectiveCleanSpecifier: string;
    try {
      const fallbackOutcome = resolveWithFallback(
        directory,
        specifier,
        isBareStyleSpecifier
      );
      effectiveSpecifier = fallbackOutcome.effectiveSpecifier;
      effectiveCleanSpecifier = stripQueryAndFragment(effectiveSpecifier);
      matchedAlias = matchPathAlias(effectiveCleanSpecifier, aliases);
      acquiredResolveResult = tryStandaloneCommonAliasFallback(
        directory,
        matchedAlias,
        acquireCanonicalResult(fallbackOutcome.result)
      );
    } catch (error: unknown) {
      assertInvariant(error instanceof Error, 'Expected resolver error');
      return {
        aliasAlternatives: [],
        aliasUsed: null,
        target: {
          reason: error.message,
          type: 'unresolved',
        },
      };
    }

    const aliasAlternatives = matchedAlias?.targets ?? [];
    const aliasUsed = matchedAlias?.alias.prefix ?? null;

    const isCandidate = isCandidateForDiscordanceCheck(
      effectiveCleanSpecifier,
      aliasUsed,
      acquiredResolveResult.builtin !== undefined,
      acquiredResolveResult.path
    );

    if (isCandidate) {
      const nonTsconfigPath = resolveWithoutTsconfig(
        directory,
        effectiveSpecifier
      );
      if (
        nonTsconfigPath === null ||
        nonTsconfigPath !== acquiredResolveResult.path
      ) {
        return {
          aliasAlternatives,
          aliasUsed,
          target: {
            reason: DISCORDANCE_REASON,
            type: 'unresolved',
          },
        };
      }
    }

    const target = classifyResolutionTarget({
      aliasAlternatives,
      aliasUsed,
      canonicalBase,
      resolveResult: acquiredResolveResult,
      specifier: effectiveSpecifier,
    });

    return {
      aliasAlternatives,
      aliasUsed,
      target,
    };
  };

  return (
    sourcePath: string,
    imports: readonly TModuleImport[]
  ): readonly TImportResolution[] => {
    const posixInputSource = toPosixPath(sourcePath);
    const resolvedSourceFile = nodePath.resolve(resolvedBase, posixInputSource);
    const directory = nodePath.dirname(resolvedSourceFile);
    const relativeSource = nodePath.relative(resolvedBase, resolvedSourceFile);
    const posixSourcePath = toPosixPath(relativeSource);

    const resolutions: TImportResolution[] = [];

    for (const [index, importItem] of imports.entries()) {
      if (importItem.specifier === null) {
        resolutions.push({
          aliasAlternatives: [],
          aliasUsed: null,
          importIndex: index,
          sourcePath: posixSourcePath,
          target: {
            reason: NON_LITERAL_DYNAMIC_IMPORT_REASON,
            type: 'unresolved',
          },
        });
      } else {
        const rawSpecifier = importItem.specifier;
        const isUnprefixedReferencePath =
          importItem.kind === 'typescript-reference-path' &&
          RELATIVE_OR_ABSOLUTE_PREFIXES.every(
            (prefix) => !rawSpecifier.startsWith(prefix)
          );
        const resolutionSpecifier = isUnprefixedReferencePath
          ? `./${rawSpecifier}`
          : rawSpecifier;
        const isStyleImport =
          importItem.kind === 'css-at-import' || importItem.kind === 'css-url';
        const isBareStyleSpecifier =
          isStyleImport &&
          CSS_NON_BARE_PREFIXES.every(
            (prefix) => !rawSpecifier.startsWith(prefix)
          );
        const cacheKey = `${directory}\0${resolutionSpecifier}\0${String(isBareStyleSpecifier)}`;
        let cached = resolutionCache.get(cacheKey);

        if (cached === undefined) {
          cached = resolveSingle(
            directory,
            resolutionSpecifier,
            isBareStyleSpecifier
          );
          resolutionCache.set(cacheKey, cached);
        }

        resolutions.push({
          aliasAlternatives: cached.aliasAlternatives,
          aliasUsed: cached.aliasUsed,
          importIndex: index,
          sourcePath: posixSourcePath,
          target: cached.target,
        });
      }
    }

    return resolutions;
  };
}
