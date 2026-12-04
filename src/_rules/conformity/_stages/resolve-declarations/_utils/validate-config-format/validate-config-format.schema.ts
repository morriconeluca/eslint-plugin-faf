import { z } from 'zod';

import { formFields } from './_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';

const EMPTY_LIST = 'configuration/empty-list';
const MISSING_ORIGIN = 'configuration/missing-origin';

const SHARED_KEYS = [
  'externalDependencies',
  'foreignDomains',
  'foreignNodes',
  'horizontalHierarchyModels',
  'mimeticPathStructures',
  'publicRootNodes',
  'roles',
  'subGraphRoles',
  'treeDependencies',
] as const;

const shapeOf = (keys: readonly string[]): z.ZodRawShape =>
  Object.fromEntries(keys.map((key) => [key, formFields.optionalProperty()]));

const keysDiagnostic = (): string =>
  formFields.encode({
    constraint: 'configuration/unknown-property',
    kind: 'keys',
  });

const fixedOrigin = (
  constraint: string,
  path: readonly PropertyKey[]
): { readonly message: string; readonly path: readonly PropertyKey[] } => ({
  message: formFields.fixed(constraint),
  path,
});

const soleOrigin = (
  value: unknown,
  key: 'rootFragments' | 'rootLayers'
): null | {
  readonly message: string;
  readonly path: readonly PropertyKey[];
} =>
  Array.isArray(value) && value.length === 0
    ? fixedOrigin(EMPTY_LIST, [key])
    : null;

const originIssue = (local: {
  readonly rootFragments?: unknown;
  readonly rootLayers?: unknown;
}): null | {
  readonly message: string;
  readonly path: readonly PropertyKey[];
} => {
  const hasLayers = local.rootLayers !== undefined;
  const hasFragments = local.rootFragments !== undefined;
  if (!hasLayers && !hasFragments) {
    return fixedOrigin(MISSING_ORIGIN, []);
  }
  if (hasLayers && hasFragments) {
    const areBothEmpty =
      Array.isArray(local.rootLayers) &&
      local.rootLayers.length === 0 &&
      Array.isArray(local.rootFragments) &&
      local.rootFragments.length === 0;
    return areBothEmpty ? fixedOrigin(MISSING_ORIGIN, []) : null;
  }
  return hasLayers
    ? soleOrigin(local.rootLayers, 'rootLayers')
    : soleOrigin(local.rootFragments, 'rootFragments');
};

const localObject = formFields.plainObject(
  z
    .strictObject(
      {
        ...shapeOf(SHARED_KEYS),
        aliases: z.any().optional(),
        horizontalHierarchies: formFields.optionalProperty(),
        rootFragments: z.any().optional(),
        rootLayers: z.any().optional(),
      },
      {
        error: keysDiagnostic,
      }
    )
    .superRefine((local, context) => {
      const issue = originIssue(local);
      if (issue !== null) {
        context.addIssue({
          code: 'custom',
          message: issue.message,
          path: [...issue.path],
        });
      }
    })
);

const commonObject = formFields.plainObject(
  z.strictObject(
    {
      ...shapeOf(['aliases', ...SHARED_KEYS]),
      horizontalHierarchies: z.any().optional(),
      rootFragments: z.any().optional(),
      rootLayers: z.any().optional(),
    },
    {
      error: keysDiagnostic,
    }
  ),
  (input) => formFields.presenceIssue(input)
);

const fafObject = formFields.plainObject(
  z.strictObject(
    {
      common: commonObject.exactOptional(),
      locals: z
        .array(localObject, {
          error: (issue) =>
            issue.input === undefined
              ? formFields.requiredAbsence()
              : formFields.nullOrType(issue.input),
        })
        .min(1, {
          error: () => formFields.fixed(EMPTY_LIST),
        })
        .readonly(),
    },
    {
      error: keysDiagnostic,
    }
  ),
  (input) =>
    input === undefined
      ? formFields.requiredAbsence()
      : formFields.nullOrType(input)
);

export const configFormatSchema = formFields.plainObject(
  z.strictObject(
    { faf: fafObject },
    {
      error: keysDiagnostic,
    }
  )
);
