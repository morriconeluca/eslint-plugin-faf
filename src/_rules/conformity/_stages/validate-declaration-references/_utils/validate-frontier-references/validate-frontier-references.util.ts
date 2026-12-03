import type {
  TFAFConfig,
  TFAFExternalDependency,
} from '../../../../../../_src@shared/_types/faf-config.type.js';
import type { TConfigOutcome } from '../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TReferenceContext } from '../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

import { createOutcome } from '../../../../../../_src@shared/_utils/create-outcome/index.js';
import { classifyTreeItem } from '../../_validate-declaration-references@shared/_utils/classify-tree-item/index.js';
import { rejectExternalDependencies } from './_utils/reject-external-dependencies/index.js';
import { rejectPublicRootNode } from './_utils/reject-public-root-node/index.js';
import { rejectTreeDependencies } from './_utils/reject-tree-dependencies/index.js';

export function validateFrontierReferences(
  config: TFAFConfig,
  context: TReferenceContext
): readonly TConfigOutcome[] {
  const isOverriddenCommonSourceInvalid = (fromPath: string): boolean => {
    const itemId = context.inventory.pathToId.get(fromPath);
    const item =
      itemId === undefined ? undefined : context.inventory.items[itemId];
    if (item === undefined || item.treeOrigin === null) {
      return false;
    }
    const owned = context.ownedOrigins.get(item.treeOrigin);
    const local =
      owned !== undefined && owned.localIndex >= 0
        ? config.faf.locals[owned.localIndex]
        : undefined;
    const tree =
      local?.externalDependencies === undefined
        ? undefined
        : context.treesByOrigin?.get(item.treeOrigin);
    if (tree === undefined) {
      return false;
    }
    const summary = classifyTreeItem({
      baseDirectory: context.baseDirectory,
      inventory: context.inventory,
      item,
      tree,
    });
    return summary !== null && !summary.isAuthorizedExternalSource;
  };

  const validateOverriddenCommonSources = (
    dependencies: readonly TFAFExternalDependency[]
  ): readonly TConfigOutcome[] => {
    const outcomes: TConfigOutcome[] = [];
    const seenFrom = new Set<string>();
    for (const [dependencyIndex, dependency] of dependencies.entries()) {
      for (const [fromIndex, fromPath] of dependency.from.entries()) {
        if (
          seenFrom.has(fromPath) ||
          !isOverriddenCommonSourceInvalid(fromPath)
        ) {
          continue;
        }

        seenFrom.add(fromPath);
        outcomes.push(
          createOutcome.configuration(
            'configuration/invalid-external-dependency-source',
            {
              element: fromPath,
              propertyPath: `faf.common.externalDependencies[${dependencyIndex}].from[${fromIndex}]`,
            }
          )
        );
      }
    }
    return outcomes;
  };

  const commonPublic = (config.faf.common?.publicRootNodes ?? []).flatMap(
    (path, index) =>
      rejectPublicRootNode(
        path,
        `faf.common.publicRootNodes[${index}]`,
        { kind: 'common' },
        context
      )
  );
  const commonTrees = rejectTreeDependencies(
    config.faf.common?.treeDependencies ?? [],
    'faf.common.treeDependencies',
    { kind: 'common' },
    context
  );
  const commonDependencies = config.faf.common?.externalDependencies ?? [];
  const commonExternal = [
    ...rejectExternalDependencies(
      commonDependencies,
      'faf.common.externalDependencies',
      { kind: 'common' },
      context
    ),
    ...validateOverriddenCommonSources(commonDependencies),
  ];
  const localOutcomes = config.faf.locals.flatMap((local, localIndex) => {
    const scope = { kind: 'local' as const, localIndex };
    const base = `faf.locals[${localIndex}]`;
    return [
      ...(local.publicRootNodes ?? []).flatMap((path, index) =>
        rejectPublicRootNode(
          path,
          `${base}.publicRootNodes[${index}]`,
          scope,
          context
        )
      ),
      ...rejectTreeDependencies(
        local.treeDependencies ?? [],
        `${base}.treeDependencies`,
        scope,
        context
      ),
      ...rejectExternalDependencies(
        local.externalDependencies ?? [],
        `${base}.externalDependencies`,
        scope,
        context
      ),
    ];
  });
  return [...commonPublic, ...commonTrees, ...commonExternal, ...localOutcomes];
}
