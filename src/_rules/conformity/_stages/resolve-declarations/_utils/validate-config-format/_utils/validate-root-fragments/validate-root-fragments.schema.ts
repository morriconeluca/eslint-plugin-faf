import { z } from 'zod';

import { formFields } from '../../_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';

const EMPTY_LIST = 'configuration/empty-list';
const EMPTY_TIER = 'configuration/empty-tier';
const INVALID_FILE = 'configuration/invalid-file-name';
const INVALID_PATH = 'configuration/invalid-literal-path';

const fileName = (): z.ZodType<string> =>
  formFields.textValue().superRefine((value, context) => {
    if (value.includes('/') || !formFields.isLiteralPath(value)) {
      context.addIssue({
        code: 'custom',
        message: formFields.fixed(INVALID_FILE),
      });
    }
  });

const literalPath = formFields.textValue().superRefine((value, context) => {
  if (!formFields.isLiteralPath(value)) {
    context.addIssue({
      code: 'custom',
      message: formFields.fixed(INVALID_PATH),
    });
  }
});

const nonEmptyNames = (item: z.ZodType<string>): z.ZodType<readonly string[]> =>
  z
    .array(item, {
      error: (issue) =>
        issue.input === undefined
          ? formFields.requiredAbsence()
          : formFields.nullOrType(issue.input),
    })
    .min(1, {
      error: () => formFields.fixed(EMPTY_LIST),
    });

const strictEdgeSchema = z.strictObject(
  {
    from: nonEmptyNames(fileName()),
    to: nonEmptyNames(literalPath),
  },
  {
    error: () =>
      formFields.encode({
        constraint: 'configuration/unknown-property',
        kind: 'keys',
      }),
  }
);

const edgeSchema = formFields.plainObject(strictEdgeSchema);

const tierSchema = z
  .array(fileName(), {
    error: (issue) => formFields.nullOrType(issue.input),
  })
  .min(1, {
    error: () => formFields.fixed(EMPTY_TIER),
  });

const fragmentShape = {
  dependencyEdges: z
    .array(edgeSchema, {
      error: (issue) => formFields.presenceIssue(issue.input),
    })
    .exactOptional(),
  path: formFields.requiredText().superRefine((value, context) => {
    if (value.length > 0 && !formFields.isLiteralPath(value)) {
      context.addIssue({
        code: 'custom',
        message: formFields.fixed(INVALID_PATH),
      });
    }
  }),
  rootNodes: z.array(tierSchema, {
    error: (issue) =>
      issue.input === undefined
        ? formFields.requiredAbsence()
        : formFields.nullOrType(issue.input),
  }),
};

const createStrictFragmentSchema = (nestedSchema: z.ZodType): z.ZodType =>
  z.strictObject(
    {
      ...fragmentShape,
      subRootFragments: z
        .array(nestedSchema, {
          error: (issue) => formFields.presenceIssue(issue.input),
        })
        .exactOptional(),
    },
    {
      error: () =>
        formFields.encode({
          constraint: 'configuration/unknown-property',
          kind: 'keys',
        }),
    }
  );

const rootFragmentSchema: z.ZodType = z.lazy(() =>
  formFields.plainObject(createStrictFragmentSchema(rootFragmentSchema))
);

export const rootFragmentsSchema = z.array(rootFragmentSchema, {
  error: (issue) => formFields.nullOrType(issue.input),
});
