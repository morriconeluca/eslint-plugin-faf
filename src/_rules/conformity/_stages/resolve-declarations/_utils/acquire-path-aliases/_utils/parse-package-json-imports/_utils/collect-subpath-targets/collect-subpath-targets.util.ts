import type { TConfigOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TCollectSubpathTargetsResult } from './collect-subpath-targets.type.js';

import { createOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import {
  PACKAGE_JSON_ELEMENT,
  PACKAGE_JSON_IMPORTS_PROPERTY_PATH,
} from '../../../../_acquire-path-aliases@shared/_constants/acquire-path-aliases.constant.js';
import { importTargetNodeSchema } from './collect-subpath-targets.schema.js';

export function collectSubpathTargets(
  entryValue: unknown,
  subpathKey: string,
  hasWildcardKey: boolean
): TCollectSubpathTargetsResult {
  const INVALID_ALIAS_SOURCE = 'configuration/invalid-alias-source' as const;
  const INVALID_TARGET_SEGMENTS = new Set(['', '.', '..']);
  const EXTERNAL_TARGET_MARKER = '<external>';

  type TResolveLocalSubpathTargetResult =
    | {
        readonly outcome: TConfigOutcome;
      }
    | {
        readonly target: string;
      };

  const createSubpathOutcome = (
    constraint:
      | 'configuration/invalid-alias-source'
      | 'configuration/unresolvable-alias-base',
    detail: string
  ): TConfigOutcome =>
    createOutcome.configuration(constraint, {
      detail,
      element: PACKAGE_JSON_ELEMENT,
      propertyPath: `${PACKAGE_JSON_IMPORTS_PROPERTY_PATH}.${subpathKey}`,
    });

  const hasValidLocalTargetSegments = (targetString: string): boolean => {
    if (targetString.includes('//')) {
      return false;
    }
    const withoutPrefix = targetString.slice(2);
    let body = withoutPrefix;
    if (hasWildcardKey && withoutPrefix.endsWith('/*')) {
      body = withoutPrefix.slice(0, -2);
    }
    if (!hasWildcardKey && withoutPrefix.endsWith('/')) {
      body = withoutPrefix.slice(0, -1);
    }
    return (
      body.length === 0 ||
      body.split('/').every((segment) => !INVALID_TARGET_SEGMENTS.has(segment))
    );
  };

  const extractTargetBase = (
    targetString: string
  ): TResolveLocalSubpathTargetResult => {
    if (hasWildcardKey) {
      const isSingleTerminalWildcard =
        targetString.endsWith('/*') &&
        targetString.indexOf('*') === targetString.length - 1;

      if (!isSingleTerminalWildcard) {
        return {
          outcome: createSubpathOutcome(
            'configuration/unresolvable-alias-base',
            `Local import target must contain a single terminal wildcard matching key: ${targetString}`
          ),
        };
      }
    } else if (targetString.includes('*')) {
      return {
        outcome: createSubpathOutcome(
          'configuration/unresolvable-alias-base',
          `Local import target must not contain wildcards when key has no wildcard: ${targetString}`
        ),
      };
    } else {
      const rawBase = targetString.slice(2);
      const trimmed = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;
      return { target: trimmed === '' ? '.' : trimmed };
    }

    const rawBase = targetString.slice(2, -2);
    const trimmed = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;
    return { target: trimmed === '' ? '.' : trimmed };
  };

  const resolveLocalSubpathTarget = (
    targetString: string
  ): TResolveLocalSubpathTargetResult => {
    if (targetString.length === 0) {
      return {
        outcome: createSubpathOutcome(
          INVALID_ALIAS_SOURCE,
          `package.json imports target path cannot be empty: ${subpathKey}`
        ),
      };
    }

    const isDisallowed =
      targetString === '.' ||
      targetString === '..' ||
      targetString.startsWith('../') ||
      targetString.startsWith('/');
    if (isDisallowed || targetString.includes('\\')) {
      return {
        outcome: createSubpathOutcome(
          INVALID_ALIAS_SOURCE,
          `package.json imports target contains invalid path syntax: ${targetString}`
        ),
      };
    }

    if (!targetString.startsWith('./')) {
      return { target: EXTERNAL_TARGET_MARKER };
    }

    if (!hasValidLocalTargetSegments(targetString)) {
      return {
        outcome: createSubpathOutcome(
          INVALID_ALIAS_SOURCE,
          `package.json imports target contains invalid path segments: ${targetString}`
        ),
      };
    }

    return extractTargetBase(targetString);
  };

  const targets: string[] = [];

  const traverse = (currentValue: unknown): null | TConfigOutcome => {
    const parsed = importTargetNodeSchema.safeParse(currentValue);
    if (!parsed.success) {
      return createSubpathOutcome(
        INVALID_ALIAS_SOURCE,
        `Invalid package.json imports target type: ${typeof currentValue}`
      );
    }
    if (typeof parsed.data === 'string') {
      const resolution = resolveLocalSubpathTarget(parsed.data);
      if ('outcome' in resolution) {
        return resolution.outcome;
      }
      targets.push(resolution.target);
      return null;
    }
    if (parsed.data === null) {
      return null;
    }
    const children = Array.isArray(parsed.data)
      ? parsed.data
      : Object.values(parsed.data);
    for (const item of children) {
      const outcome = traverse(item);
      if (outcome !== null) {
        return outcome;
      }
    }
    return null;
  };

  const failureOutcome = traverse(entryValue);
  if (failureOutcome !== null) {
    return { outcome: failureOutcome };
  }

  const uniqueTargets: string[] = [];
  for (const target of targets) {
    if (!uniqueTargets.includes(target)) {
      uniqueTargets.push(target);
    }
  }
  return { targets: uniqueTargets };
}
