import { z } from 'zod';

import { formFields } from '../../_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';
import {
  CONSTRAINT_EMPTY_STRING,
  CONSTRAINT_INVALID_ALIAS_KEY,
  CONSTRAINT_INVALID_LITERAL_PATH,
  CONSTRAINT_INVALID_TYPE,
  CONSTRAINT_NULL_FORBIDDEN,
} from './validate-aliases.constant.js';

const ALLOWED_ALIAS_PREFIXES = new Set(['#', '$', '@', '~']);
const INVALID_ALIAS_SEGMENTS = new Set(['', '.', '..']);

const hasDisallowedCharacters = (key: string): boolean =>
  key.endsWith('/') || key.includes('*') || key.includes('\\');

const isValidAliasKey = (key: string): boolean => {
  const firstChar = key[0] ?? '';
  if (
    !ALLOWED_ALIAS_PREFIXES.has(firstChar) ||
    hasDisallowedCharacters(key) ||
    key.includes('//')
  ) {
    return false;
  }
  const body = key.slice(key.startsWith('#/') ? 2 : 1);
  return (
    body.length > 0 &&
    body.split('/').every((segment) => !INVALID_ALIAS_SEGMENTS.has(segment))
  );
};

export const aliasesSchema = z
  .record(
    z.string(),
    z
      .string({
        error: (issue) =>
          formFields.fixed(
            issue.input === null
              ? CONSTRAINT_NULL_FORBIDDEN
              : CONSTRAINT_INVALID_TYPE
          ),
      })
      .min(1, {
        error: () => formFields.fixed(CONSTRAINT_EMPTY_STRING),
      }),
    {
      error: (issue) =>
        formFields.fixed(
          issue.input === null
            ? CONSTRAINT_NULL_FORBIDDEN
            : CONSTRAINT_INVALID_TYPE
        ),
    }
  )
  .superRefine((aliases, context) => {
    for (const [key, value] of Object.entries(aliases)) {
      if (key.length === 0) {
        context.addIssue({
          code: 'custom',
          message: formFields.fixed(CONSTRAINT_EMPTY_STRING),
          path: [],
        });
      } else {
        if (!isValidAliasKey(key)) {
          context.addIssue({
            code: 'custom',
            message: formFields.fixed(CONSTRAINT_INVALID_ALIAS_KEY),
            path: [key],
          });
        }
      }
      if (
        value.includes('*') ||
        (value.length > 0 && !formFields.isLiteralPath(value))
      ) {
        context.addIssue({
          code: 'custom',
          message: formFields.fixed(CONSTRAINT_INVALID_LITERAL_PATH),
          path: [key],
        });
      }
    }
  });
