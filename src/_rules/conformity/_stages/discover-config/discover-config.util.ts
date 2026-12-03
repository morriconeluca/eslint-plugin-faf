import nodePath from 'node:path';

import type { TResult } from '../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TDiscoverConfigInput,
  TDiscoverConfigResult,
} from './discover-config.type.js';

import { CONFIG_FILE_NAME } from '../../../../_src@shared/_constants/faf.constant.js';
import { createOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';

export function resolveDiscoveredConfig(
  input: TDiscoverConfigInput,
  checkIsFile: (candidatePath: string) => TResult<boolean>
): TDiscoverConfigResult {
  const missingConfigFile = 'configuration/missing-config-file';

  if (input.configFile !== undefined) {
    const candidatePath = nodePath.isAbsolute(input.configFile)
      ? nodePath.normalize(input.configFile)
      : nodePath.resolve(input.workingDirectory, input.configFile);
    const check = checkIsFile(candidatePath);
    if (!check.ok) {
      return check;
    }
    return check.value
      ? {
          ok: true,
          value: {
            configDirectory: nodePath.dirname(candidatePath),
            configPath: candidatePath,
          },
        }
      : {
          ok: false,
          outcomes: [
            createOutcome.configuration(missingConfigFile, {
              element: candidatePath,
              propertyPath: 'settings.faf.configFile',
            }),
          ],
        };
  }

  let currentDirectory = nodePath.resolve(input.workingDirectory);
  for (;;) {
    const candidatePath = nodePath.join(currentDirectory, CONFIG_FILE_NAME);
    const check = checkIsFile(candidatePath);
    if (!check.ok) {
      return check;
    }
    if (check.value) {
      return {
        ok: true,
        value: {
          configDirectory: currentDirectory,
          configPath: candidatePath,
        },
      };
    }

    const parentDirectory = nodePath.dirname(currentDirectory);
    if (parentDirectory === currentDirectory) {
      return {
        ok: false,
        outcomes: [
          createOutcome.configuration(missingConfigFile, {
            element: nodePath.resolve(input.workingDirectory),
            propertyPath: 'faf',
          }),
        ],
      };
    }
    currentDirectory = parentDirectory;
  }
}
