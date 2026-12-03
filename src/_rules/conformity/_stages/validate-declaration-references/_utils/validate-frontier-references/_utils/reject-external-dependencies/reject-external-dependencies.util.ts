import nodePath from 'node:path';

import type { TFAFExternalDependency } from '../../../../../../../../_src@shared/_types/faf-config.type.js';
import type { TConfigOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TInventoryItem } from '../../../../../../_conformity@shared/_types/verification-model.type.js';
import type {
  TReferenceContext,
  TScopeBinding,
} from '../../../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { rejectReferenceScope } from '../../../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

export function rejectExternalDependencies(
  dependencies: readonly TFAFExternalDependency[],
  basePath: string,
  scope: TScopeBinding,
  context: TReferenceContext
): readonly TConfigOutcome[] {
  const rejectExternalSource = (
    path: string,
    propertyPath: string
  ): readonly TConfigOutcome[] =>
    rejectReferenceScope({
      context,
      expectedKind: 'file-or-directory',
      label: 'External dependency source',
      path,
      propertyPath,
      scope,
    });

  const hasContainedTreeOrigin = (directoryPath: string): boolean => {
    for (const originPath of context.ownedOrigins.keys()) {
      if (directoryPath === '.' || originPath.startsWith(`${directoryPath}/`)) {
        return true;
      }
    }
    return false;
  };

  const isInsideAnyOriginRealPath = (realPath: string): boolean => {
    for (const originPath of context.ownedOrigins.keys()) {
      const originId = context.inventory.pathToId.get(originPath);
      const originItem =
        originId === undefined ? undefined : context.inventory.items[originId];
      const originReal = originItem?.realPath ?? originPath;
      if (originReal === '.') {
        if (!nodePath.posix.isAbsolute(realPath)) {
          return true;
        }
        continue;
      }
      const prefix = originReal === '/' ? '/' : `${originReal}/`;
      if (realPath === originReal || realPath.startsWith(prefix)) {
        return true;
      }
    }
    return false;
  };

  const isTargetInsideTree = (path: string, item: TInventoryItem): boolean => {
    if (
      item.treeOrigin !== null ||
      (item.kind === 'directory' &&
        (hasContainedTreeOrigin(path) || hasContainedTreeOrigin(item.realPath)))
    ) {
      return true;
    }
    const realTargetId = context.inventory.realPathToId.get(item.realPath);
    const realTarget =
      realTargetId === undefined
        ? undefined
        : context.inventory.items[realTargetId];
    return (
      (realTarget !== undefined && realTarget.treeOrigin !== null) ||
      isInsideAnyOriginRealPath(item.realPath)
    );
  };

  const rejectExternalTarget = (
    path: string,
    propertyPath: string
  ): readonly TConfigOutcome[] => {
    if (
      context.aliasPrefixes.some(
        (prefix) => path === prefix || path.startsWith(`${prefix}/`)
      )
    ) {
      return [
        createOutcome.configuration(
          'configuration/external-dependency-to-alias',
          {
            element: path,
            propertyPath,
          }
        ),
      ];
    }
    if (path.split('/').includes('node_modules')) {
      return [
        createOutcome.configuration(
          'configuration/external-dependency-to-library',
          {
            element: path,
            propertyPath,
          }
        ),
      ];
    }

    const id = context.inventory.pathToId.get(path);
    const item = id === undefined ? undefined : context.inventory.items[id];
    if (item === undefined) {
      return [
        createOutcome.configuration('configuration/non-existent-path', {
          detail: `External dependency target "${path}" does not exist under configuration base "${context.baseDirectory}".`,
          element: path,
          propertyPath,
        }),
      ];
    }
    if (item.realPath.split('/').includes('node_modules')) {
      return [
        createOutcome.configuration(
          'configuration/external-dependency-to-library',
          {
            element: path,
            propertyPath,
          }
        ),
      ];
    }
    if (isTargetInsideTree(path, item)) {
      return [
        createOutcome.configuration(
          'configuration/external-dependency-to-inside-tree',
          {
            element: path,
            propertyPath,
          }
        ),
      ];
    }
    return [];
  };

  return dependencies.flatMap((dependency, index) => {
    const prefix = `${basePath}[${index}]`;
    return [
      ...dependency.from.flatMap((path, fromIndex) =>
        rejectExternalSource(path, `${prefix}.from[${fromIndex}]`)
      ),
      ...dependency.to.flatMap((path, toIndex) =>
        rejectExternalTarget(path, `${prefix}.to[${toIndex}]`)
      ),
    ];
  });
}
