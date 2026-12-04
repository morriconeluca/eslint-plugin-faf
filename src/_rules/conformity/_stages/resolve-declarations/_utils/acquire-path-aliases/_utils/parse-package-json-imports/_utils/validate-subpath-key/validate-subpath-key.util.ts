import type { TConfigOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TValidateSubpathKeyResult } from './validate-subpath-key.type.js';

import { createOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import {
  PACKAGE_JSON_ELEMENT,
  PACKAGE_JSON_IMPORTS_PROPERTY_PATH,
} from '../../../../_acquire-path-aliases@shared/_constants/acquire-path-aliases.constant.js';

export function validateSubpathKey(key: string): TValidateSubpathKeyResult {
  const INVALID_ALIAS_SOURCE = 'configuration/invalid-alias-source' as const;
  const UNRESOLVABLE_ALIAS_BASE =
    'configuration/unresolvable-alias-base' as const;
  const INVALID_SUBPATH_SEGMENTS = new Set(['', '.', '..']);

  const createSubpathOutcome = (
    constraint:
      | 'configuration/invalid-alias-key'
      | 'configuration/invalid-alias-source'
      | 'configuration/unresolvable-alias-base',
    detail: string
  ): TConfigOutcome =>
    createOutcome.configuration(constraint, {
      detail,
      element: PACKAGE_JSON_ELEMENT,
      propertyPath: `${PACKAGE_JSON_IMPORTS_PROPERTY_PATH}.${key}`,
    });

  const hasValidSubpathSegments = (hasWildcardKey: boolean): boolean => {
    if (
      (!hasWildcardKey && key.endsWith('/')) ||
      key.includes('\\') ||
      key.includes('//')
    ) {
      return false;
    }
    const withoutWildcard = hasWildcardKey ? key.slice(0, -2) : key;
    const body = withoutWildcard.slice(
      withoutWildcard.startsWith('#/') ? 2 : 1
    );
    return (
      body.length > 0 &&
      body.split('/').every((segment) => !INVALID_SUBPATH_SEGMENTS.has(segment))
    );
  };

  if (key === '#' || !key.startsWith('#')) {
    return {
      outcome: createSubpathOutcome(
        INVALID_ALIAS_SOURCE,
        `package.json imports subpath keys must start with '#' followed by a path: ${key}`
      ),
    };
  }

  const starMatches = key.match(/\*/g);
  const starCount = starMatches === null ? 0 : starMatches.length;

  if (starCount > 1) {
    return {
      outcome: createSubpathOutcome(
        UNRESOLVABLE_ALIAS_BASE,
        `package.json imports subpath key cannot contain multiple wildcards: ${key}`
      ),
    };
  }

  const hasWildcardKey = starCount === 1;
  if (hasWildcardKey && !key.endsWith('/*')) {
    return {
      outcome: createSubpathOutcome(
        UNRESOLVABLE_ALIAS_BASE,
        `Wildcard in package.json imports subpath key must be terminal and preceded by a slash: ${key}`
      ),
    };
  }

  if (!hasValidSubpathSegments(hasWildcardKey)) {
    return {
      outcome: createSubpathOutcome(
        INVALID_ALIAS_SOURCE,
        `package.json imports subpath key has invalid syntax or path segments: ${key}`
      ),
    };
  }

  return {
    hasWildcardKey,
    prefix: hasWildcardKey ? key.slice(0, -2) : key,
  };
}
