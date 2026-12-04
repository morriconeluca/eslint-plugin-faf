import nodePath from 'node:path';

import type {
  TDirectoryClassification,
  TDirectoryParent,
  TTreeClassificationContext,
} from '../../../../_classify-taxonomy@shared/_types/classify-taxonomy.type.js';

import { toPosixPath } from '../../../../../../../../_src@shared/_utils/to-posix-path/index.js';
import {
  DOT_PATH,
  SHARED_SUFFIX,
  UNDERSCORE,
} from '../../../../_classify-taxonomy@shared/_constants/classification-constraints.constant.js';
import { readPathName } from '../../../../_classify-taxonomy@shared/_utils/read-path-name/index.js';
import { createDirectoryBase } from '../../_classify-directory@shared/_utils/create-directory-base/index.js';

export function resolveDeclaredDirectory(
  path: string,
  parent: TDirectoryParent,
  context: TTreeClassificationContext
): null | TDirectoryClassification {
  const enclosedFragmentPath =
    parent.domainKind === 'fragment' ? parent.path : parent.parentFragmentPath;

  const resolveFractalBranch = (name: string): TDirectoryClassification => {
    const parentName =
      parent.path === DOT_PATH
        ? nodePath.posix.basename(toPosixPath(context.baseDirectory))
        : readPathName(parent.path);
    const scope = parentName.startsWith(UNDERSCORE)
      ? parentName.slice(1)
      : parentName;
    if (
      scope.length === 0 ||
      name !== `${UNDERSCORE}${scope}${SHARED_SUFFIX}`
    ) {
      return createDirectoryBase(enclosedFragmentPath);
    }
    return {
      ...createDirectoryBase(enclosedFragmentPath),
      domainKind: 'fractal-branch',
    };
  };

  const isForeign =
    context.foreignDomainPaths.has(path) ||
    parent.domainKind === 'foreign-domain';
  if (isForeign) {
    return {
      ...createDirectoryBase(enclosedFragmentPath),
      domainKind: 'foreign-domain',
    };
  }

  const name = readPathName(path);
  const isSharedSuffix = name.endsWith(SHARED_SUFFIX);

  if (context.rootFragmentPaths.has(path)) {
    const isCategoryName = context.catalog.categoryToRole.has(name);
    if (isSharedSuffix || isCategoryName) {
      return createDirectoryBase(enclosedFragmentPath);
    }
    return {
      ...createDirectoryBase(null),
      domainKind: 'root-fragment',
    };
  }

  return isSharedSuffix && name.startsWith(UNDERSCORE)
    ? resolveFractalBranch(name)
    : null;
}
