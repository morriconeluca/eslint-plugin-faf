import nodePath from 'node:path';

import type { TConfigConstraint } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TLoadConfigResult } from '../../_load-config@shared/_types/load-config.type.js';
import type { TClassifyWorkerOutcomeInput } from './classify-worker-outcome.type.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { isExtensionlessLocalModuleError } from './_utils/is-extensionless-local-module-error/index.js';
import {
  workerErrorSchema,
  workerMessageSchema,
} from './classify-worker-outcome.schema.js';

export function classifyWorkerOutcome(
  input: TClassifyWorkerOutcomeInput
): TLoadConfigResult {
  const CONFIG_LOAD_FAILURE = 'configuration/config-load-failure' as const;
  const COMMONJS_PACKAGE_TYPE = 'configuration/commonjs-package-type' as const;
  const INVALID_PAYLOAD_MESSAGE =
    'Worker terminated without transmitting a valid configuration payload';
  const DEFAULT_PROPERTY = 'default';

  const { configPath, rawMessage } = input;
  const configElement = nodePath.basename(configPath);
  const isCommonJs = input.packageJson?.['type'] === 'commonjs';

  const makeFailure = (
    constraint: TConfigConstraint,
    loadedFiles: readonly string[],
    detail?: string
  ): TLoadConfigResult => ({
    loadedFiles,
    ok: false,
    outcomes: [
      createOutcome.configuration(constraint, {
        ...(detail !== undefined && { detail }),
        element: configElement,
        propertyPath: DEFAULT_PROPERTY,
      }),
    ],
  });

  const classifyError = (
    errorPayload: unknown,
    loadedFiles: readonly string[]
  ): TLoadConfigResult => {
    const parsedError = workerErrorSchema.safeParse(errorPayload);
    const code = parsedError.success ? parsedError.data.code : undefined;
    const message = parsedError.success ? (parsedError.data.message ?? '') : '';
    const codeSuffix = code === undefined ? '' : ` (code: ${code})`;

    if (
      code === 'ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX' ||
      message.includes('TypeScript enum is not supported')
    ) {
      return makeFailure(
        'configuration/unsupported-typescript-syntax',
        loadedFiles,
        `Non-strippable TypeScript syntax violates configuration constraints: ${message}${codeSuffix}`
      );
    }

    if (
      code === 'ERR_MODULE_NOT_FOUND' &&
      isExtensionlessLocalModuleError(message)
    ) {
      return makeFailure(
        'configuration/unresolved-relative-import',
        loadedFiles,
        `Relative import without explicit file extension violates configuration constraints: ${message}${codeSuffix}`
      );
    }

    return isCommonJs
      ? makeFailure(
          COMMONJS_PACKAGE_TYPE,
          loadedFiles,
          `Package configuration declaring "type": "commonjs" violates configuration constraints: ${message}${codeSuffix}. TypeScript ES module loading requires "type": "module" in package.json.`
        )
      : makeFailure(
          CONFIG_LOAD_FAILURE,
          loadedFiles,
          `Failed to load ${configElement}: ${message}${codeSuffix}`
        );
  };

  const parsedMessage = workerMessageSchema.safeParse(rawMessage);
  if (!parsedMessage.success) {
    return makeFailure(CONFIG_LOAD_FAILURE, [], INVALID_PAYLOAD_MESSAGE);
  }

  const payload = parsedMessage.data;
  const loadedFiles = payload.loadedFiles ?? [];

  if (payload.kind === 'error') {
    return classifyError(payload.error, loadedFiles);
  }

  if (isCommonJs) {
    return makeFailure(
      COMMONJS_PACKAGE_TYPE,
      loadedFiles,
      'Package configuration declaring "type": "commonjs" violates configuration constraints. TypeScript ES module loading requires "type": "module" in package.json.'
    );
  }

  if (payload.kind === 'value') {
    return {
      ok: true,
      value: {
        config: payload.value,
        configDirectory: nodePath.dirname(configPath),
        configPath,
        loadedFiles: payload.loadedFiles,
      },
    };
  }

  if (payload.kind === 'clone-error') {
    const cloneMessage =
      typeof payload.message === 'string'
        ? payload.message
        : 'Unknown data clone error';
    return makeFailure(
      'configuration/unclonable-config-value',
      loadedFiles,
      `Exported configuration default value could not be cloned via structured clone: ${cloneMessage}`
    );
  }

  const simpleConstraintMap: Readonly<
    Record<'function' | 'missing' | 'thenable', TConfigConstraint>
  > = {
    function: 'configuration/invalid-default-export-function',
    missing: 'configuration/missing-default-export',
    thenable: 'configuration/invalid-default-export-promise',
  };

  return makeFailure(simpleConstraintMap[payload.kind], loadedFiles);
}
