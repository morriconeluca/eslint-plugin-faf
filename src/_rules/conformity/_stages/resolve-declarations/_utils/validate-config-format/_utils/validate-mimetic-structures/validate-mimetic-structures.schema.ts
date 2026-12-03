import { z } from 'zod';

import { formFields } from '../../_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';

const EMPTY_LIST = 'configuration/empty-list';
const INVALID_PATH = 'configuration/invalid-literal-path';

const pathItem = formFields.textValue().superRefine((value, context) => {
  if (!formFields.isLiteralPath(value)) {
    context.addIssue({
      code: 'custom',
      message: formFields.fixed(INVALID_PATH),
    });
  }
});

const actionItem = formFields.textValue();

const structureSchema = formFields.plainObject(
  z.strictObject(
    {
      actions: z
        .array(actionItem, {
          error: (issue) => formFields.presenceIssue(issue.input),
        })
        .min(1, {
          error: () => formFields.fixed(EMPTY_LIST),
        })
        .exactOptional(),
      paths: z
        .array(pathItem, {
          error: (issue) =>
            issue.input === undefined
              ? formFields.requiredAbsence()
              : formFields.nullOrType(issue.input),
        })
        .min(1, {
          error: () => formFields.fixed(EMPTY_LIST),
        }),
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

export const mimeticStructuresSchema = z.array(structureSchema, {
  error: (issue) => formFields.nullOrType(issue.input),
});
