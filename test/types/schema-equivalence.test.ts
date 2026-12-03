import { beforeAll, describe, expect, it } from 'vitest';

import {
  compileInBothModes,
  CONFIG_TYPES_IMPORT,
  WARMUP_TIMEOUT_MS,
  warmupTypeHarness,
} from './type-harness.js';

const EQUALS_HELPER = `
type TEquals<TLeft, TRight> =
  (<T>() => T extends TLeft ? 1 : 2) extends <T>() => T extends TRight ? 1 : 2
    ? true
    : false;
`;

const BIDIRECTIONAL_EQUIVALENCE_SNIPPET = `
import type { z } from 'zod';
${CONFIG_TYPES_IMPORT}
import type { TResult } from './src/_src@shared/_utils/create-outcome/index.js';
import type { validateConfigFormat } from './src/_rules/conformity/_stages/resolve-declarations/_utils/validate-config-format/index.js';
import type { aliasesSchema } from './src/_rules/conformity/_stages/resolve-declarations/_utils/validate-config-format/_utils/validate-aliases/validate-aliases.schema.js';
import type { dependenciesSchema } from './src/_rules/conformity/_stages/resolve-declarations/_utils/validate-config-format/_utils/validate-dependencies/validate-dependencies.schema.js';
import type { foreignNodesSchema } from './src/_rules/conformity/_stages/resolve-declarations/_utils/validate-config-format/_utils/validate-foreign-nodes/validate-foreign-nodes.schema.js';
import type { hierarchiesSchema } from './src/_rules/conformity/_stages/resolve-declarations/_utils/validate-config-format/_utils/validate-hierarchies/validate-hierarchies.schema.js';
import type { mimeticStructuresSchema } from './src/_rules/conformity/_stages/resolve-declarations/_utils/validate-config-format/_utils/validate-mimetic-structures/validate-mimetic-structures.schema.js';
import type { rootLayersSchema } from './src/_rules/conformity/_stages/resolve-declarations/_utils/validate-config-format/_utils/validate-root-layers/validate-root-layers.schema.js';

${EQUALS_HELPER}

type TDeepReadonly<T> = T extends readonly (infer U)[]
  ? readonly TDeepReadonly<U>[]
  : T extends Record<string, unknown>
    ? { readonly [K in keyof T]: TDeepReadonly<T[K]> }
    : T;

type TValidateReturn = ReturnType<typeof validateConfigFormat>;
type TValidatedConfig = Extract<TValidateReturn, { readonly ok: true }>['value'];

const returnMatchesResult: TEquals<TValidateReturn, TResult<TFAFConfig>> = true;
const valueMatchesConfig: TEquals<TValidatedConfig, TFAFConfig> = true;

type TSubSchemaAcceptsConfig = [
  NonNullable<TFAFCommonConfig['aliases']> extends TDeepReadonly<
    z.output<typeof aliasesSchema>
  >
    ? true
    : false,
  NonNullable<TFAFLocalConfig['rootLayers']> extends TDeepReadonly<
    z.output<typeof rootLayersSchema>
  >
    ? true
    : false,
  NonNullable<TFAFSharedConfig['publicRootNodes']> extends TDeepReadonly<
    z.output<typeof dependenciesSchema.publicRootNodes>
  >
    ? true
    : false,
  NonNullable<TFAFSharedConfig['treeDependencies']> extends TDeepReadonly<
    z.output<typeof dependenciesSchema.pairs>
  >
    ? true
    : false,
  NonNullable<TFAFSharedConfig['externalDependencies']> extends TDeepReadonly<
    z.output<typeof dependenciesSchema.pairs>
  >
    ? true
    : false,
  NonNullable<TFAFSharedConfig['foreignDomains']> extends TDeepReadonly<
    z.output<typeof foreignNodesSchema.domains>
  >
    ? true
    : false,
  NonNullable<TFAFSharedConfig['horizontalHierarchyModels']> extends TDeepReadonly<
    z.output<typeof hierarchiesSchema.models>
  >
    ? true
    : false,
  NonNullable<TFAFLocalConfig['horizontalHierarchies']> extends TDeepReadonly<
    z.output<typeof hierarchiesSchema.horizontal>
  >
    ? true
    : false,
  NonNullable<TFAFSharedConfig['mimeticPathStructures']> extends TDeepReadonly<
    z.output<typeof mimeticStructuresSchema>
  >
    ? true
    : false,
];

const allSubSchemasAligned: TEquals<
  TSubSchemaAcceptsConfig,
  [true, true, true, true, true, true, true, true, true]
> = true;
`;

const MUTATION_SNIPPETS: readonly {
  readonly description: string;
  readonly mutationType: string;
}[] = [
  {
    description: 'extra property on root TFAFConfig',
    mutationType: 'TFAFConfig & { readonly extra: string }',
  },
  {
    description: 'extra property on faf body',
    mutationType:
      "{ readonly faf: TFAFConfig['faf'] & { readonly extra: string } }",
  },
  {
    description: 'optional locals property on faf body',
    mutationType:
      "{ readonly faf: { readonly common?: TFAFCommonConfig; readonly locals?: TFAFConfig['faf']['locals'] } }",
  },
  {
    description: 'possibly empty locals array instead of TFAFNonEmptyArray',
    mutationType:
      '{ readonly faf: { readonly common?: TFAFCommonConfig; readonly locals: readonly TFAFLocalConfig[] } }',
  },
  {
    description: 'required common property on faf body',
    mutationType:
      "{ readonly faf: { readonly common: TFAFCommonConfig; readonly locals: TFAFConfig['faf']['locals'] } }",
  },
  {
    description: 'mutable top-level faf property',
    mutationType: '{ -readonly [K in keyof TFAFConfig]: TFAFConfig[K] }',
  },
  {
    description: 'aliases allowed inside TFAFLocalConfig',
    mutationType:
      "{ readonly faf: { readonly common?: TFAFCommonConfig; readonly locals: TFAFNonEmptyArray<Omit<TFAFLocalConfig, 'aliases'> & { readonly aliases?: Readonly<Record<string, string>> }> } }",
  },
  {
    description: 'rootLayers allowed inside TFAFCommonConfig',
    mutationType:
      "{ readonly faf: { readonly common?: Omit<TFAFCommonConfig, 'rootLayers'> & { readonly rootLayers?: readonly string[] }; readonly locals: TFAFConfig['faf']['locals'] } }",
  },
  {
    description: 'horizontalHierarchies allowed inside TFAFCommonConfig',
    mutationType:
      "{ readonly faf: { readonly common?: Omit<TFAFCommonConfig, 'horizontalHierarchies'> & { readonly horizontalHierarchies?: readonly TFAFHorizontalHierarchy[] }; readonly locals: TFAFConfig['faf']['locals'] } }",
  },
  {
    description:
      'TFAFRole allowing isCategoryNode: false with implicitRoleExtensions',
    mutationType:
      "{ readonly faf: { readonly common?: Omit<TFAFCommonConfig, 'roles'> & { readonly roles?: readonly { readonly allowMultipleSymbols?: boolean; readonly category: string; readonly implicitRoleExtensions?: TFAFNonEmptyArray<string>; readonly isCategoryNode?: boolean; readonly name: string }[] }; readonly locals: TFAFConfig['faf']['locals'] } }",
  },
  {
    description: 'TFAFSubGraphRole allowing allowMultipleSymbols',
    mutationType:
      "{ readonly faf: { readonly common?: Omit<TFAFCommonConfig, 'subGraphRoles'> & { readonly subGraphRoles?: readonly { readonly allowMultipleSymbols?: boolean; readonly name: string }[] }; readonly locals: TFAFConfig['faf']['locals'] } }",
  },
  {
    description: 'optional path on TFAFRootFragment',
    mutationType:
      "{ readonly faf: { readonly common?: TFAFCommonConfig; readonly locals: TFAFNonEmptyArray<Omit<TFAFLocalConfig, 'rootFragments'> & { readonly rootFragments?: readonly (Omit<TFAFRootFragment, 'path'> & { readonly path?: string })[] }> } }",
  },
];

describe('Zod schema equivalence with TFAFConfig', () => {
  beforeAll(() => {
    warmupTypeHarness();
  }, WARMUP_TIMEOUT_MS);

  it('verifies bidirectional equivalence between validateConfigFormat, sub-schemas, and TFAFConfig in both optional-property modes', () => {
    const result = compileInBothModes(BIDIRECTIONAL_EQUIVALENCE_SNIPPET);
    expect(result.strictErrors).toHaveLength(0);
    expect(result.looseErrors).toHaveLength(0);
  });

  it.each(MUTATION_SNIPPETS)(
    'rejects structural mutation: $description in both optional-property modes',
    ({ mutationType }) => {
      const snippet = `
${CONFIG_TYPES_IMPORT}
${EQUALS_HELPER}
type TMutated = ${mutationType};
const matches: TEquals<TMutated, TFAFConfig> = true;
`;
      const result = compileInBothModes(snippet);
      expect(result.strictErrors.length).toBeGreaterThan(0);
      expect(result.looseErrors.length).toBeGreaterThan(0);
    }
  );
});
