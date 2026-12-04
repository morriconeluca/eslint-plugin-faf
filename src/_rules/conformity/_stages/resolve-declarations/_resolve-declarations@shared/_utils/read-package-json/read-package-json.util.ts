import nodeFs from 'node:fs';
import nodePath from 'node:path';

import type {
  TConfigOutcome,
  TResult,
} from '../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TPackageJsonData,
  TReadPackageJsonInput,
  TReadPackageJsonResult,
} from './read-package-json.type.js';

import { createOutcome } from '../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { packageJsonObjectSchema } from './read-package-json.schema.js';

export function readPackageJson(
  input: TReadPackageJsonInput
): TReadPackageJsonResult {
  const invalidPackageJson = 'configuration/invalid-package-json';

  type TCandidateStatus =
    | { readonly kind: 'error'; readonly outcome: TConfigOutcome }
    | { readonly kind: 'file'; readonly path: string }
    | { readonly kind: 'missing' };

  const inspectPackageCandidate = (candidatePath: string): TCandidateStatus => {
    try {
      const stats = nodeFs.statSync(candidatePath, { throwIfNoEntry: false });
      if (stats === undefined) {
        return { kind: 'missing' };
      }
      if (!stats.isFile()) {
        return {
          kind: 'error',
          outcome: createOutcome.configuration(invalidPackageJson, {
            detail: `package.json at ${candidatePath} is not a regular file`,
            element: candidatePath,
            propertyPath: '',
          }),
        };
      }
      return { kind: 'file', path: candidatePath };
    } catch (error: unknown) {
      return {
        kind: 'error',
        outcome: createOutcome.configuration(invalidPackageJson, {
          detail: `Failed to inspect package.json at ${candidatePath}: ${String(error)}`,
          element: candidatePath,
          propertyPath: '',
        }),
      };
    }
  };

  const findNearestPackageJson = (
    startDirectory: string
  ): TResult<null | string> => {
    let currentDirectory = nodePath.resolve(startDirectory);
    for (;;) {
      const status = inspectPackageCandidate(
        nodePath.join(currentDirectory, 'package.json')
      );
      if (status.kind === 'error') {
        return { ok: false, outcomes: [status.outcome] };
      }
      if (status.kind === 'file') {
        return { ok: true, value: status.path };
      }
      const parentDirectory = nodePath.dirname(currentDirectory);
      if (parentDirectory === currentDirectory) {
        return { ok: true, value: null };
      }
      currentDirectory = parentDirectory;
    }
  };

  const nearest = findNearestPackageJson(input.directory);
  if (!nearest.ok) {
    return nearest;
  }
  if (nearest.value === null) {
    return {
      ok: true,
      value: {
        present: false,
      },
    };
  }

  const packagePath = nearest.value;
  try {
    const rawContent = nodeFs.readFileSync(packagePath, 'utf8');
    const parsed = packageJsonObjectSchema.safeParse(JSON.parse(rawContent));

    if (!parsed.success) {
      return {
        ok: false,
        outcomes: [
          createOutcome.configuration(invalidPackageJson, {
            detail: `package.json at ${packagePath} does not contain a JSON object`,
            element: packagePath,
            propertyPath: '',
          }),
        ],
      };
    }

    const packageJsonData: TPackageJsonData = {
      packageJson: parsed.data,
      present: true,
    };

    return {
      ok: true,
      value: packageJsonData,
    };
  } catch (error: unknown) {
    const errorMessage = String(error);

    return {
      ok: false,
      outcomes: [
        createOutcome.configuration(invalidPackageJson, {
          detail: `Failed to parse package.json at ${packagePath}: ${errorMessage}`,
          element: packagePath,
          propertyPath: '',
        }),
      ],
    };
  }
}
