import nodePath from 'node:path';

import type { TConfigOutcome } from '../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TInventoryItem } from '../../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TOriginDirectoryCheck } from '../../../../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

import { createOutcome } from '../../../../../../../../../_src@shared/_utils/create-outcome/index.js';

export function rejectOriginDirectory(
  check: TOriginDirectoryCheck
): readonly TConfigOutcome[] {
  const evaluateOriginPair = (
    item: TInventoryItem,
    otherPath: string,
    otherItem: TInventoryItem,
    isLaterInOrder: boolean
  ): null | TConfigOutcome => {
    if (item.realPath === otherItem.realPath) {
      const isSymlinkPriority = item.isSymlink && !otherItem.isSymlink;
      const isEqualSymlinkLater =
        item.isSymlink === otherItem.isSymlink && isLaterInOrder;
      if (isSymlinkPriority || isEqualSymlinkLater) {
        return createOutcome.configuration(
          'configuration/overlapping-origins',
          {
            detail: `Origin '${check.path}' resolves to the same physical directory as origin '${otherPath}'`,
            element: check.path,
            propertyPath: check.propertyPath,
          }
        );
      }
      return null;
    }

    const containerPrefix =
      otherItem.realPath === '/' ? '/' : `${otherItem.realPath}/`;
    const isContained =
      otherItem.realPath === '.'
        ? !nodePath.posix.isAbsolute(item.realPath)
        : item.realPath.startsWith(containerPrefix);

    if (isContained) {
      return createOutcome.configuration(
        'configuration/origin-contained-in-other-tree',
        {
          detail: `${check.label} "${check.path}" resolves inside tree "${otherPath}".`,
          element: check.path,
          propertyPath: check.propertyPath,
        }
      );
    }

    return null;
  };

  const findCheckIndex = (): number => {
    let index = 0;
    for (const originPath of check.context.ownedOrigins.keys()) {
      if (originPath === check.path) {
        return index;
      }
      index += 1;
    }
    return -1;
  };

  const findPhysicalOriginOverlap = (
    item: TInventoryItem
  ): readonly TConfigOutcome[] => {
    const checkIndex = findCheckIndex();
    let otherIndex = 0;

    for (const otherPath of check.context.ownedOrigins.keys()) {
      const currentIndex = otherIndex;
      otherIndex += 1;
      const otherId =
        otherPath === check.path
          ? undefined
          : check.context.inventory.pathToId.get(otherPath);
      const otherItem =
        otherId === undefined
          ? undefined
          : check.context.inventory.items[otherId];
      if (otherItem === undefined || otherItem.kind !== 'directory') {
        continue;
      }

      const overlap = evaluateOriginPair(
        item,
        otherPath,
        otherItem,
        checkIndex > currentIndex
      );
      if (overlap !== null) {
        return [overlap];
      }
    }

    return [];
  };

  const id = check.context.inventory.pathToId.get(check.path);
  if (id === undefined) {
    return [
      createOutcome.configuration('configuration/non-existent-path', {
        detail: `${check.label} "${check.path}" does not exist under configuration base "${check.context.baseDirectory}".`,
        element: check.path,
        propertyPath: check.propertyPath,
      }),
    ];
  }

  const item = check.context.inventory.items[id];
  if (item === undefined) {
    return [
      createOutcome.configuration('configuration/expected-directory', {
        detail: `${check.label} "${check.path}" is not a resolved directory in the inventory.`,
        element: check.path,
        propertyPath: check.propertyPath,
      }),
    ];
  }

  if (item.kind !== 'directory') {
    return [
      createOutcome.configuration('configuration/expected-directory', {
        detail: `${check.label} "${check.path}" must be a directory.`,
        element: check.path,
        propertyPath: check.propertyPath,
      }),
    ];
  }

  if (item.treeOrigin !== null && item.treeOrigin !== check.path) {
    return [
      createOutcome.configuration(
        'configuration/origin-contained-in-other-tree',
        {
          detail: `${check.label} "${check.path}" is contained in tree "${item.treeOrigin}".`,
          element: check.path,
          propertyPath: check.propertyPath,
        }
      ),
    ];
  }

  return findPhysicalOriginOverlap(item);
}
