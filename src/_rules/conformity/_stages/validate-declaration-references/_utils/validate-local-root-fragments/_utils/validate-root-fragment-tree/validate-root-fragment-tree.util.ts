import type { TFAFRootFragment } from '../../../../../../../../_src@shared/_types/faf-config.type.js';
import type { TConfigOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TReferenceContext } from '../../../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { rejectOriginDirectory } from '../../_validate-local-root-fragments@shared/_utils/reject-origin-directory/index.js';
import { rejectDependencyEdges } from './_utils/reject-dependency-edges/index.js';
import { rejectNestedRootFragment } from './_utils/reject-nested-root-fragment/index.js';
import { rejectRootNodes } from './_utils/reject-root-nodes/index.js';

export function validateRootFragmentTree(
  rootFragment: TFAFRootFragment,
  parentPath: null | string,
  treeOrigin: string,
  localIndex: number,
  pathPrefix: string,
  context: TReferenceContext
): readonly TConfigOutcome[] {
  const seenPaths = new Set<string>([rootFragment.path]);

  const visit = (
    current: TFAFRootFragment,
    currentParentPath: null | string,
    currentPrefix: string
  ): readonly TConfigOutcome[] => {
    const pathOutcomes =
      currentParentPath === null
        ? rejectOriginDirectory({
            context,
            label: 'Declared root fragment directory',
            path: current.path,
            propertyPath: `${currentPrefix}.path`,
          })
        : rejectNestedRootFragment(
            current.path,
            currentParentPath,
            `${currentPrefix}.path`,
            localIndex,
            context
          );
    const children = current.subRootFragments ?? [];
    const childOutcomes = children.flatMap((child, index) => {
      const childPrefix = `${currentPrefix}.subRootFragments[${index}]`;
      const duplicateOutcomes = seenPaths.has(child.path)
        ? [
            createOutcome.configuration('configuration/duplicate-element', {
              element: child.path,
              propertyPath: `${childPrefix}.path`,
            }),
          ]
        : [];
      seenPaths.add(child.path);
      return [...duplicateOutcomes, ...visit(child, current.path, childPrefix)];
    });
    return [
      ...pathOutcomes,
      ...rejectRootNodes(current, currentPrefix, localIndex, context),
      ...rejectDependencyEdges(current, treeOrigin, currentPrefix, context),
      ...childOutcomes,
    ];
  };

  return visit(rootFragment, parentPath, pathPrefix);
}
