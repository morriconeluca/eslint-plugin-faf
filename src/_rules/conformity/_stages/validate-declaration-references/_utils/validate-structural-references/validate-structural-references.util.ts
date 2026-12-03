import type {
  TFAFConfig,
  TFAFHorizontalHierarchy,
  TFAFMimeticPathStructure,
} from '../../../../../../_src@shared/_types/faf-config.type.js';
import type { TConfigOutcome } from '../../../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TReferenceContext,
  TScopeBinding,
} from '../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

import { createOutcome } from '../../../../../../_src@shared/_utils/create-outcome/index.js';
import { classifyTreeItem } from '../../_validate-declaration-references@shared/_utils/classify-tree-item/index.js';
import { rejectHierarchyPaths } from './_utils/reject-hierarchy-paths/index.js';
import { rejectMimeticStructures } from './_utils/reject-mimetic-structures/index.js';

export function validateStructuralReferences(
  config: TFAFConfig,
  context: TReferenceContext
): readonly TConfigOutcome[] {
  const validateStructuralSection = (
    hierarchies: readonly TFAFHorizontalHierarchy[] | undefined,
    structures: readonly TFAFMimeticPathStructure[] | undefined,
    basePath: string,
    scope: TScopeBinding
  ): readonly TConfigOutcome[] => [
    ...rejectHierarchyPaths(
      hierarchies ?? [],
      `${basePath}.horizontalHierarchies`,
      scope,
      context
    ),
    ...rejectMimeticStructures(
      structures ?? [],
      `${basePath}.mimeticPathStructures`,
      scope,
      context
    ),
  ];

  const isOverriddenCommonMimeticInvalid = (
    mimeticPath: string,
    commonMimeticPaths: ReadonlySet<string>
  ): boolean => {
    const itemId = context.inventory.pathToId.get(mimeticPath);
    const item =
      itemId === undefined ? undefined : context.inventory.items[itemId];
    if (
      item === undefined ||
      item.kind !== 'directory' ||
      item.treeOrigin === null
    ) {
      return false;
    }
    const owned = context.ownedOrigins.get(item.treeOrigin);
    const local =
      owned !== undefined && owned.localIndex >= 0
        ? config.faf.locals[owned.localIndex]
        : undefined;
    const tree =
      local?.mimeticPathStructures === undefined
        ? undefined
        : context.treesByOrigin?.get(item.treeOrigin);
    if (tree === undefined) {
      return false;
    }
    const summary = classifyTreeItem({
      baseDirectory: context.baseDirectory,
      extraMimeticPaths: commonMimeticPaths,
      inventory: context.inventory,
      item,
      tree,
    });
    return summary !== null && !summary.isMimeticCategoryEligible;
  };

  const validateOverriddenCommonMimetic = (
    structures: readonly TFAFMimeticPathStructure[]
  ): readonly TConfigOutcome[] => {
    const outcomes: TConfigOutcome[] = [];
    const seen = new Set<string>();
    const commonMimeticPaths = new Set<string>(
      structures.flatMap((structure) => structure.paths)
    );
    for (const [structIndex, structure] of structures.entries()) {
      for (const [pathIndex, mimeticPath] of structure.paths.entries()) {
        if (seen.has(mimeticPath)) {
          continue;
        }
        seen.add(mimeticPath);
        if (isOverriddenCommonMimeticInvalid(mimeticPath, commonMimeticPaths)) {
          outcomes.push(
            createOutcome.configuration(
              'configuration/incompatible-mimetic-designation',
              {
                element: mimeticPath,
                propertyPath: `faf.common.mimeticPathStructures[${structIndex}].paths[${pathIndex}]`,
              }
            )
          );
        }
      }
    }
    return outcomes;
  };

  const commonStructures = config.faf.common?.mimeticPathStructures;
  const commonOutcomes = [
    ...validateStructuralSection(undefined, commonStructures, 'faf.common', {
      kind: 'common',
    }),
    ...validateOverriddenCommonMimetic(commonStructures ?? []),
  ];
  const localOutcomes = config.faf.locals.flatMap((local, localIndex) =>
    validateStructuralSection(
      local.horizontalHierarchies,
      local.mimeticPathStructures,
      `faf.locals[${localIndex}]`,
      { kind: 'local', localIndex }
    )
  );
  return [...commonOutcomes, ...localOutcomes];
}
