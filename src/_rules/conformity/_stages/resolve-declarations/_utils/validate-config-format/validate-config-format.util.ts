import type { TFAFConfig } from '../../../../../../_src@shared/_types/faf-config.type.js';
import type {
  TConfigOutcome,
  TResult,
} from '../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { THierarchyModelCheckScope } from './_utils/check-hierarchy-model-conflicts/index.js';
import type {
  TRolesValidationResult,
  TSubGraphRoleEntry,
} from './_validate-config-format@shared/_types/validate-config-format.type.js';

import { createOutcome } from '../../../../../../_src@shared/_utils/create-outcome/index.js';
import { isPlainRecord } from '../../../../../../_src@shared/_utils/is-plain-record/index.js';
import { checkCatalogInvariants } from './_utils/check-catalog-invariants/index.js';
import { checkHierarchyModelConflicts } from './_utils/check-hierarchy-model-conflicts/index.js';
import { validateAliases } from './_utils/validate-aliases/index.js';
import { validateDependencies } from './_utils/validate-dependencies/index.js';
import { validateForeignNodes } from './_utils/validate-foreign-nodes/index.js';
import { validateHierarchies } from './_utils/validate-hierarchies/index.js';
import { validateMimeticStructures } from './_utils/validate-mimetic-structures/index.js';
import { validateRoles } from './_utils/validate-roles/index.js';
import { validateRootFragments } from './_utils/validate-root-fragments/index.js';
import { validateRootLayers } from './_utils/validate-root-layers/index.js';
import { validateSubGraphRoles } from './_utils/validate-sub-graph-roles/index.js';
import { translateConfigIssues } from './_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';
import { CONSTRAINT_SCOPE_MISMATCH } from './validate-config-format.constant.js';
import { configFormatSchema } from './validate-config-format.schema.js';

export function validateConfigFormat(raw: unknown): TResult<TFAFConfig> {
  type TCommonScopeInfo = {
    readonly categoryNames: null | ReadonlySet<string>;
    readonly horizontalHierarchyModels: unknown;
    readonly roles: null | TRolesValidationResult;
    readonly subGraphs: null | readonly TSubGraphRoleEntry[];
  };

  type TSharedValidationInfo = {
    readonly categoryNames: null | ReadonlySet<string>;
    readonly roles: null | TRolesValidationResult;
    readonly subGraphs: null | readonly TSubGraphRoleEntry[];
  };

  const findCyclicChildrenPath = (
    value: Readonly<Record<string, unknown>> | readonly unknown[],
    currentPath: string,
    ancestors: Set<object>
  ): null | string => {
    const entries: readonly (readonly [string, unknown])[] = Array.isArray(
      value
    )
      ? value.map((item, index) => [`${currentPath}[${index}]`, item] as const)
      : Object.entries(value).map(([key, item]) => [
          currentPath.length === 0 ? key : `${currentPath}.${key}`,
          item,
        ]);
    for (const [nextPath, item] of entries) {
      const cycle = findCyclicPath(item, nextPath, ancestors);
      if (cycle !== null) {
        return cycle;
      }
    }
    return null;
  };

  const findCyclicPath = (
    value: unknown,
    currentPath: string,
    ancestors: Set<object>
  ): null | string => {
    if (typeof value !== 'object' || value === null) {
      return null;
    }
    if (ancestors.has(value)) {
      return currentPath;
    }
    if (!Array.isArray(value) && !isPlainRecord(value)) {
      return null;
    }
    ancestors.add(value);
    const cycle = findCyclicChildrenPath(value, currentPath, ancestors);
    ancestors.delete(value);
    return cycle;
  };

  const appendUniqueOutcomes = (
    target: TConfigOutcome[],
    seenKeys: Set<string>,
    candidates: readonly TConfigOutcome[]
  ): void => {
    for (const outcome of candidates) {
      const key = `${outcome.constraint}\0${outcome.propertyPath}`;
      if (seenKeys.has(key)) {
        continue;
      }

      seenKeys.add(key);
      target.push(outcome);
    }
  };

  const cyclicPath = findCyclicPath(raw, '', new Set());
  if (cyclicPath !== null) {
    return {
      ok: false,
      outcomes: [
        createOutcome.configuration('configuration/invalid-type', {
          detail: 'Configuration contains a circular reference',
          propertyPath: cyclicPath,
        }),
      ],
    };
  }

  const isFafConfig = (
    _candidate: unknown,
    outcomeCount: number
  ): _candidate is TFAFConfig => outcomeCount === 0;

  const extractCategoryNames = (
    roles: TRolesValidationResult
  ): ReadonlySet<string> =>
    new Set(roles.roleEntries.map((entry) => entry.category));

  const scopeOutcome = (propertyPath: string): TConfigOutcome =>
    createOutcome.configuration(CONSTRAINT_SCOPE_MISMATCH, {
      propertyPath,
    });

  const pushShared = (
    record: Readonly<Record<string, unknown>>,
    basePath: string,
    outcomes: TConfigOutcome[]
  ): TSharedValidationInfo => {
    const roles = validateRoles(record['roles'], basePath);
    const subGraphs = validateSubGraphRoles(record['subGraphRoles'], basePath);
    outcomes.push(
      ...roles.outcomes,
      ...subGraphs.outcomes,
      ...checkCatalogInvariants(roles, subGraphs.entries),
      ...validateForeignNodes(record, basePath),
      ...validateHierarchies(record, basePath),
      ...validateDependencies(record, basePath),
      ...validateMimeticStructures(record['mimeticPathStructures'], basePath)
    );
    const hasRoles =
      Object.hasOwn(record, 'roles') && record['roles'] !== undefined;
    const hasSubGraphs =
      Object.hasOwn(record, 'subGraphRoles') &&
      record['subGraphRoles'] !== undefined;
    return {
      categoryNames: hasRoles ? extractCategoryNames(roles) : null,
      roles: hasRoles ? roles : null,
      subGraphs: hasSubGraphs ? subGraphs.entries : null,
    };
  };

  const collectCommon = (
    common: unknown,
    modelScopes: THierarchyModelCheckScope[],
    outcomes: TConfigOutcome[]
  ): TCommonScopeInfo => {
    if (!isPlainRecord(common)) {
      return {
        categoryNames: null,
        horizontalHierarchyModels: null,
        roles: null,
        subGraphs: null,
      };
    }
    for (const key of [
      'horizontalHierarchies',
      'rootLayers',
      'rootFragments',
    ]) {
      if (Object.hasOwn(common, key)) {
        outcomes.push(scopeOutcome(`faf.common.${key}`));
      }
    }
    if (common['aliases'] !== undefined) {
      outcomes.push(...validateAliases(common['aliases'], 'faf.common'));
    }
    const shared = pushShared(common, 'faf.common', outcomes);
    const horizontalHierarchyModels =
      Object.hasOwn(common, 'horizontalHierarchyModels') &&
      common['horizontalHierarchyModels'] !== undefined
        ? common['horizontalHierarchyModels']
        : null;
    if (horizontalHierarchyModels !== null && shared.categoryNames !== null) {
      modelScopes.push({
        basePropertyPath: 'faf.common.horizontalHierarchyModels',
        categoryNames: shared.categoryNames,
        models: horizontalHierarchyModels,
      });
    }
    return {
      categoryNames: shared.categoryNames,
      horizontalHierarchyModels,
      roles: shared.roles,
      subGraphs: shared.subGraphs,
    };
  };

  const checkEffectiveCatalog = (
    commonInfo: TCommonScopeInfo,
    localShared: TSharedValidationInfo,
    seenCatalogKeys: Set<string>,
    outcomes: TConfigOutcome[]
  ): void => {
    const hasLocalRoles = localShared.roles !== null;
    const hasLocalSubGraphs = localShared.subGraphs !== null;
    if (hasLocalRoles === hasLocalSubGraphs) {
      return;
    }
    const effectiveRoles = localShared.roles ?? commonInfo.roles;
    const effectiveSubGraphs =
      localShared.subGraphs ?? commonInfo.subGraphs ?? [];
    if (effectiveRoles === null || effectiveSubGraphs.length === 0) {
      return;
    }
    appendUniqueOutcomes(
      outcomes,
      seenCatalogKeys,
      checkCatalogInvariants(effectiveRoles, effectiveSubGraphs)
    );
  };

  const collectLocal = (
    local: unknown,
    localPath: string,
    commonInfo: TCommonScopeInfo,
    modelScopes: THierarchyModelCheckScope[],
    seenCatalogKeys: Set<string>,
    outcomes: TConfigOutcome[]
  ): void => {
    if (!isPlainRecord(local)) {
      return;
    }
    if (Object.hasOwn(local, 'aliases')) {
      outcomes.push(scopeOutcome(`${localPath}.aliases`));
    }
    outcomes.push(
      ...validateRootLayers(local['rootLayers'], localPath),
      ...validateRootFragments(local['rootFragments'], localPath)
    );
    const localShared = pushShared(local, localPath, outcomes);
    for (const outcome of outcomes) {
      seenCatalogKeys.add(`${outcome.constraint}\0${outcome.propertyPath}`);
    }
    checkEffectiveCatalog(commonInfo, localShared, seenCatalogKeys, outcomes);
    const effectiveCategories =
      localShared.categoryNames ?? commonInfo.categoryNames;
    if (effectiveCategories === null) {
      return;
    }
    const hasLocalModels =
      Object.hasOwn(local, 'horizontalHierarchyModels') &&
      local['horizontalHierarchyModels'] !== undefined;
    const horizontalHierarchyModels = hasLocalModels
      ? local['horizontalHierarchyModels']
      : commonInfo.horizontalHierarchyModels;
    const modelsPath = hasLocalModels
      ? `${localPath}.horizontalHierarchyModels`
      : 'faf.common.horizontalHierarchyModels';
    modelScopes.push({
      basePropertyPath: modelsPath,
      categoryNames: effectiveCategories,
      models: horizontalHierarchyModels,
    });
  };

  const collectBody = (
    record: Readonly<Record<string, unknown>>,
    outcomes: TConfigOutcome[]
  ): void => {
    if (!isPlainRecord(record['faf'])) {
      return;
    }
    const faf = record['faf'];
    const modelScopes: THierarchyModelCheckScope[] = [];
    const seenCatalogKeys = new Set<string>();
    const commonInfo = collectCommon(faf['common'], modelScopes, outcomes);
    for (const outcome of outcomes) {
      seenCatalogKeys.add(`${outcome.constraint}\0${outcome.propertyPath}`);
    }
    const locals = faf['locals'];
    if (Array.isArray(locals)) {
      for (const [index, local] of locals.entries()) {
        collectLocal(
          local,
          `faf.locals[${index}]`,
          commonInfo,
          modelScopes,
          seenCatalogKeys,
          outcomes
        );
      }
    }
    outcomes.push(...checkHierarchyModelConflicts(modelScopes));
  };

  const shaped = configFormatSchema.safeParse(raw);
  const outcomes: TConfigOutcome[] = shaped.success
    ? []
    : [...translateConfigIssues(shaped.error.issues, raw, '')];
  const nullForbiddenPaths = new Set(
    outcomes
      .filter(
        (outcome) => outcome.constraint === 'configuration/null-forbidden'
      )
      .map((outcome) => outcome.propertyPath)
  );
  if (isPlainRecord(raw)) {
    const bodyOutcomes: TConfigOutcome[] = [];
    collectBody(raw, bodyOutcomes);
    for (const outcome of bodyOutcomes) {
      if (!nullForbiddenPaths.has(outcome.propertyPath)) {
        outcomes.push(outcome);
      }
    }
  }
  return shaped.success && outcomes.length === 0 && isFafConfig(raw, 0)
    ? { ok: true, value: raw }
    : { ok: false, outcomes };
}
