import { z } from 'zod';

import { formFields } from '../../_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';

const EMPTY_LIST = 'configuration/empty-list';
const INVALID_TYPE = 'configuration/invalid-type';
const KEBAB_CASE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const UNDERSCORE_KEBAB_CASE_PATTERN = /^_[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const roleName = formFields.requiredText().superRefine((value, context) => {
  if (value.length > 0 && !KEBAB_CASE_PATTERN.test(value)) {
    context.addIssue({
      code: 'custom',
      message: formFields.fixed(INVALID_TYPE),
    });
  }
});

const categoryName = formFields.requiredText().superRefine((value, context) => {
  if (value.length > 0 && !UNDERSCORE_KEBAB_CASE_PATTERN.test(value)) {
    context.addIssue({
      code: 'custom',
      message: formFields.fixed(INVALID_TYPE),
    });
  }
});

const roleStrictObjectSchema = z.strictObject(
  {
    allowMultipleSymbols: z
      .boolean({
        error: (issue) => formFields.presenceIssue(issue.input),
      })
      .exactOptional(),
    category: categoryName,
    implicitRoleExtensions: z
      .array(formFields.textValue(), {
        error: (issue) => formFields.nullOrType(issue.input),
      })
      .min(1, {
        error: () => formFields.fixed(EMPTY_LIST),
      })
      .exactOptional(),
    isCategoryNode: z
      .boolean({
        error: (issue) => formFields.presenceIssue(issue.input),
      })
      .exactOptional(),
    name: roleName,
  },
  {
    error: () =>
      formFields.encode({
        constraint: 'configuration/unknown-property',
        kind: 'keys',
      }),
  }
);

const roleObjectSchema = formFields.plainObject(roleStrictObjectSchema);

const roleGroupSchema = z.array(roleObjectSchema).min(1, {
  error: () => formFields.fixed(EMPTY_LIST),
});

const roleItemSchema = z.unknown().superRefine((item, context) => {
  const parsed = Array.isArray(item)
    ? roleGroupSchema.safeParse(item)
    : roleObjectSchema.safeParse(item);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      context.addIssue({ ...issue, path: [...issue.path] });
    }
  }
});

export const rolesSchema = z.array(roleItemSchema, {
  error: (issue) => formFields.nullOrType(issue.input),
});
