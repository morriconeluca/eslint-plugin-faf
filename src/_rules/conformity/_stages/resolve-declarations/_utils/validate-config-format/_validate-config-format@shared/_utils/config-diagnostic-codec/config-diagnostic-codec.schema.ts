import { z } from 'zod';

import { isPlainRecord } from '../../../../../../../../../_src@shared/_utils/is-plain-record/index.js';
import { DIAGNOSTIC_PREFIX } from './config-diagnostic-codec.constant.js';

const NULL_FORBIDDEN = 'configuration/null-forbidden';
const INVALID_TYPE = 'configuration/invalid-type';
const EMPTY_STRING = 'configuration/empty-string';
const EXPLICIT_UNDEFINED = 'configuration/explicit-undefined';
const MISSING_PROPERTY = 'configuration/missing-property';
const INVALID_CONFIG_PATH_SEGMENTS = new Set(['', '.', '..']);

const isLiteralPath = (path: string): boolean => {
  if (path === '.') {
    return true;
  }
  if (path.includes('\\')) {
    return false;
  }
  return path
    .split('/')
    .every((segment) => !INVALID_CONFIG_PATH_SEGMENTS.has(segment));
};

const encode = (diagnostic: Readonly<Record<string, unknown>>): string =>
  `${DIAGNOSTIC_PREFIX}${JSON.stringify(diagnostic)}`;

const fixed = (constraint: string): string =>
  encode({
    constraint,
    kind: 'fixed',
  });

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

const nullOrType = (input: unknown): string =>
  fixed(input === null ? NULL_FORBIDDEN : INVALID_TYPE);

const optionalProperty = (): z.ZodType =>
  z
    .custom<unknown>((value) => value !== null && value !== undefined, {
      error: (issue) =>
        fixed(issue.input === null ? NULL_FORBIDDEN : EXPLICIT_UNDEFINED),
    })
    .exactOptional();

const plainObject = <TOutput>(
  schema: z.ZodType<TOutput>,
  onNonPlain: (input: unknown) => string = nullOrType
): z.ZodType<TOutput> =>
  z.custom<TOutput>().superRefine((value, context) => {
    if (!isPlainRecord(value)) {
      context.addIssue({
        code: 'custom',
        message: onNonPlain(value),
      });
      return;
    }
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        context.addIssue({ ...issue, path: [...issue.path] });
      }
    }
  });

const requiredAbsence = (): string =>
  encode({
    emptyList: null,
    explicit: {
      constraint: EXPLICIT_UNDEFINED,
      kind: 'fixed',
    },
    invalid: {
      constraint: INVALID_TYPE,
      kind: 'fixed',
    },
    kind: 'absent',
    missing: {
      constraint: MISSING_PROPERTY,
      kind: 'fixed',
    },
  });

const presenceIssue = (input: unknown): string => {
  if (input === null) {
    return fixed(NULL_FORBIDDEN);
  }
  if (input === undefined) {
    return fixed(EXPLICIT_UNDEFINED);
  }
  return fixed(INVALID_TYPE);
};

const requiredText = (): z.ZodType<string> =>
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? requiredAbsence() : nullOrType(issue.input),
    })
    .min(1, {
      error: () => fixed(EMPTY_STRING),
    });

const textValue = (): z.ZodType<string> =>
  z
    .string({
      error: (issue) => nullOrType(issue.input),
    })
    .min(1, {
      error: () => fixed(EMPTY_STRING),
    });

export const formFields = {
  encode,
  fixed,
  isLiteralPath,
  isNonEmptyString,
  nullOrType,
  optionalProperty,
  plainObject,
  presenceIssue,
  requiredAbsence,
  requiredText,
  textValue,
};
