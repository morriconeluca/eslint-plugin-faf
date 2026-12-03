import { z } from 'zod';

import { formFields } from '../../_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';

const INVALID_TYPE = 'configuration/invalid-type';
const KEBAB_CASE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const subGraphRoleName = formFields
  .requiredText()
  .superRefine((value, context) => {
    if (value.length > 0 && !KEBAB_CASE_PATTERN.test(value)) {
      context.addIssue({
        code: 'custom',
        message: formFields.fixed(INVALID_TYPE),
      });
    }
  });

const subGraphRoleSchema = formFields.plainObject(
  z.strictObject(
    {
      name: subGraphRoleName,
    },
    {
      error: () =>
        formFields.encode({
          constraint: 'configuration/unknown-property',
          kind: 'keys',
        }),
    }
  )
);

export const subGraphRolesSchema = z.array(subGraphRoleSchema, {
  error: (issue) => formFields.nullOrType(issue.input),
});
