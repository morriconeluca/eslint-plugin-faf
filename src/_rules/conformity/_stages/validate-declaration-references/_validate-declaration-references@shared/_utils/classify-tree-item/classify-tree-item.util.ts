import nodePath from 'node:path';

import type {
  TEffectiveForeignFamily,
  TEffectiveRootFragment,
  TInventoryItem,
} from '../../../../../_conformity@shared/_types/verification-model.type.js';
import type {
  TClassifyTreeItemInput,
  TDirectoryStepState,
  TTreeItemClassificationSummary,
} from './classify-tree-item.type.js';

import { toPosixPath } from '../../../../../../../_src@shared/_utils/to-posix-path/index.js';
import { compileForeignPattern } from '../../../../../_conformity@shared/_utils/compile-foreign-pattern/index.js';

export function classifyTreeItem(
  input: TClassifyTreeItemInput
): null | TTreeItemClassificationSummary {
  const { baseDirectory, extraMimeticPaths, inventory, item, tree } = input;

  const DOMAIN_CATEGORY = 'category';
  const DOMAIN_FOREIGN = 'foreign-domain';
  const DOMAIN_ROOT_FRAGMENT = 'root-fragment';
  const FORM_FRAGMENTS = 'fragments';
  const SHARED_SUFFIX = '@shared';
  const UNDERSCORE = '_';

  const unclassifiableState = (path: string): TDirectoryStepState => ({
    domainKind: null,
    form: null,
    isMimeticContext: false,
    path,
  });

  const collectRootIndices = (
    rootFragments: readonly TEffectiveRootFragment[],
    rootFragmentPaths: Set<string>,
    rootNodePaths: Set<string>
  ): void => {
    for (const fragment of rootFragments) {
      rootFragmentPaths.add(fragment.path);
      for (const node of fragment.rootNodes) {
        const nodePath =
          fragment.path === '.' ? node.name : `${fragment.path}/${node.name}`;
        rootNodePaths.add(nodePath);
      }
      collectRootIndices(
        fragment.subRootFragments,
        rootFragmentPaths,
        rootNodePaths
      );
    }
  };

  const collectDirectoryChain = (
    startItem: TInventoryItem
  ): null | readonly TInventoryItem[] => {
    const chain: TInventoryItem[] = [];
    const visited = new Set<number>();
    let current: TInventoryItem | undefined = startItem;

    while (current !== undefined && !visited.has(current.id)) {
      visited.add(current.id);
      chain.push(current);
      if (current.path === tree.originPath) {
        chain.reverse();
        return chain;
      }
      current =
        current.parentId === null
          ? undefined
          : inventory.items[current.parentId];
    }

    return null;
  };

  const isForeignDomainPath = (path: string): boolean =>
    tree.foreignDomains.some(
      (domainPath) =>
        domainPath !== tree.originPath &&
        (path === domainPath || path.startsWith(`${domainPath}/`))
    );

  const isMatchingForeignFamily = (filePath: string): boolean => {
    const isMatchingScope = (
      scopePath: string,
      family: TEffectiveForeignFamily
    ): boolean => {
      const isDotScope = scopePath === '.';
      if (!isDotScope && !filePath.startsWith(`${scopePath}/`)) {
        return false;
      }
      const relative = isDotScope
        ? filePath
        : filePath.slice(scopePath.length + 1);
      return family.patterns.some((pattern) => {
        const compiled = compileForeignPattern(pattern);
        return compiled.ok && compiled.matcher(relative);
      });
    };

    return tree.foreignNodes.families.some((family) =>
      family.paths.some((scopePath) => isMatchingScope(scopePath, family))
    );
  };

  const resolveFractalBranchStep = (
    directoryPath: string,
    directoryName: string,
    parentPath: string
  ): TDirectoryStepState => {
    const parentName =
      parentPath === '.'
        ? nodePath.posix.basename(toPosixPath(baseDirectory))
        : nodePath.posix.basename(parentPath);
    const scope = parentName.startsWith(UNDERSCORE)
      ? parentName.slice(1)
      : parentName;
    const isMatchesBranch =
      scope.length > 0 &&
      directoryName === `${UNDERSCORE}${scope}${SHARED_SUFFIX}`;
    return isMatchesBranch
      ? {
          domainKind: 'fractal-branch',
          form: null,
          isMimeticContext: false,
          path: directoryPath,
        }
      : unclassifiableState(directoryPath);
  };

  const resolveCategoryOrFragmentStep = (
    directoryPath: string,
    directoryName: string,
    parent: TDirectoryStepState,
    mimeticPaths: ReadonlySet<string>
  ): null | TDirectoryStepState => {
    if (parent.isMimeticContext && directoryName.startsWith(UNDERSCORE)) {
      return {
        domainKind: 'path-sub-category',
        form: parent.form,
        isMimeticContext: true,
        path: directoryPath,
      };
    }

    const categoryRole = tree.catalog.categoryToRole.get(directoryName);
    if (categoryRole !== undefined) {
      return {
        domainKind: DOMAIN_CATEGORY,
        form: categoryRole.form,
        isMimeticContext:
          categoryRole.form === FORM_FRAGMENTS &&
          mimeticPaths.has(directoryPath),
        path: directoryPath,
      };
    }

    if (
      parent.form === FORM_FRAGMENTS &&
      !directoryName.startsWith(UNDERSCORE)
    ) {
      return {
        domainKind: 'fragment',
        form: null,
        isMimeticContext: false,
        path: directoryPath,
      };
    }

    return null;
  };

  const resolveLayerOrSubCategoryStep = (
    directoryPath: string,
    directoryName: string,
    parent: TDirectoryStepState
  ): TDirectoryStepState => {
    const isAdmitsLayers =
      parent.domainKind === 'fractal-branch' ||
      parent.domainKind === 'layer' ||
      parent.domainKind === 'root-layer';
    if (isAdmitsLayers && directoryName.startsWith(UNDERSCORE)) {
      return {
        domainKind: 'layer',
        form: null,
        isMimeticContext: false,
        path: directoryPath,
      };
    }

    const isAdmitsSubCategories =
      parent.domainKind === DOMAIN_CATEGORY ||
      parent.domainKind === 'sub-category';
    const isEligibleSubCategoryParent =
      isAdmitsSubCategories && !parent.isMimeticContext;
    if (isEligibleSubCategoryParent && directoryName.startsWith(UNDERSCORE)) {
      return {
        domainKind: 'sub-category',
        form: parent.form,
        isMimeticContext: false,
        path: directoryPath,
      };
    }

    return unclassifiableState(directoryPath);
  };

  const resolveDeclaredDirectoryStep = (
    directoryPath: string,
    directoryName: string,
    parent: TDirectoryStepState,
    rootFragmentPaths: ReadonlySet<string>
  ): null | TDirectoryStepState => {
    const isUndeclaredFrontier =
      parent.domainKind === DOMAIN_ROOT_FRAGMENT &&
      !directoryName.startsWith(UNDERSCORE) &&
      !rootFragmentPaths.has(directoryPath);
    if (isUndeclaredFrontier) {
      return unclassifiableState(directoryPath);
    }

    const isSharedSuffix = directoryName.endsWith(SHARED_SUFFIX);
    if (rootFragmentPaths.has(directoryPath)) {
      const isCategoryName = tree.catalog.categoryToRole.has(directoryName);
      return isSharedSuffix || isCategoryName
        ? unclassifiableState(directoryPath)
        : {
            domainKind: DOMAIN_ROOT_FRAGMENT,
            form: null,
            isMimeticContext: false,
            path: directoryPath,
          };
    }

    return isSharedSuffix && directoryName.startsWith(UNDERSCORE)
      ? resolveFractalBranchStep(directoryPath, directoryName, parent.path)
      : null;
  };

  const stepDirectoryState = (
    directoryPath: string,
    parent: TDirectoryStepState,
    rootFragmentPaths: ReadonlySet<string>,
    mimeticPaths: ReadonlySet<string>
  ): TDirectoryStepState => {
    if (
      parent.domainKind === DOMAIN_FOREIGN ||
      isForeignDomainPath(directoryPath)
    ) {
      return {
        domainKind: DOMAIN_FOREIGN,
        form: null,
        isMimeticContext: false,
        path: directoryPath,
      };
    }

    if (parent.domainKind === null) {
      return unclassifiableState(directoryPath);
    }

    const directoryName = nodePath.posix.basename(directoryPath);
    const declared = resolveDeclaredDirectoryStep(
      directoryPath,
      directoryName,
      parent,
      rootFragmentPaths
    );
    return (
      declared ??
      resolveCategoryOrFragmentStep(
        directoryPath,
        directoryName,
        parent,
        mimeticPaths
      ) ??
      resolveLayerOrSubCategoryStep(directoryPath, directoryName, parent)
    );
  };

  const summarizeItem = (
    state: TDirectoryStepState,
    rootNodePaths: ReadonlySet<string>
  ): TTreeItemClassificationSummary => {
    if (item.kind === 'directory') {
      return {
        isAuthorizedExternalSource:
          state.domainKind !== null && state.domainKind !== DOMAIN_FOREIGN,
        isMimeticCategoryEligible:
          state.domainKind === DOMAIN_CATEGORY && state.form === FORM_FRAGMENTS,
      };
    }

    const isForeignFile =
      state.domainKind === DOMAIN_FOREIGN ||
      tree.foreignNodes.individualPaths.includes(item.path) ||
      isMatchingForeignFamily(item.path);
    if (isForeignFile || state.domainKind === null) {
      return {
        isAuthorizedExternalSource: false,
        isMimeticCategoryEligible: false,
      };
    }

    if (state.domainKind === DOMAIN_ROOT_FRAGMENT) {
      return {
        isAuthorizedExternalSource: rootNodePaths.has(item.path),
        isMimeticCategoryEligible: false,
      };
    }

    const isAccessNode =
      state.domainKind === 'fragment' &&
      nodePath.posix.basename(item.path) === 'index.ts';
    return {
      isAuthorizedExternalSource: !isAccessNode,
      isMimeticCategoryEligible: false,
    };
  };

  const resolveStartDirectory = (): TInventoryItem | undefined => {
    if (item.kind === 'directory') {
      return item;
    }
    return item.parentId === null ? undefined : inventory.items[item.parentId];
  };

  const startDirectory = resolveStartDirectory();
  const chain =
    startDirectory === undefined ? null : collectDirectoryChain(startDirectory);
  if (chain === null) {
    return null;
  }

  const rootFragmentPaths = new Set<string>();
  const rootNodePaths = new Set<string>();
  collectRootIndices(tree.rootFragments, rootFragmentPaths, rootNodePaths);

  const mimeticPaths = new Set<string>(
    tree.mimeticPathStructures.flatMap((structure) => structure.paths)
  );
  if (extraMimeticPaths !== undefined) {
    for (const extraPath of extraMimeticPaths) {
      mimeticPaths.add(extraPath);
    }
  }

  let state: TDirectoryStepState = {
    domainKind: tree.originKind,
    form: null,
    isMimeticContext: false,
    path: tree.originPath,
  };
  for (const directoryItem of chain.slice(1)) {
    state = stepDirectoryState(
      directoryItem.path,
      state,
      rootFragmentPaths,
      mimeticPaths
    );
  }

  return summarizeItem(state, rootNodePaths);
}
