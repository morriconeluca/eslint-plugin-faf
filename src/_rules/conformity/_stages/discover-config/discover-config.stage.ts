import nodeFs from 'node:fs';

import type {
  TDiscoverConfigInput,
  TDiscoverConfigResult,
} from './discover-config.type.js';

import { createOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';
import { resolveDiscoveredConfig } from './discover-config.util.js';

export function discoverConfig(
  input: TDiscoverConfigInput
): TDiscoverConfigResult {
  return resolveDiscoveredConfig(input, (candidatePath) => {
    try {
      const stats = nodeFs.statSync(candidatePath, {
        throwIfNoEntry: false,
      });
      return { ok: true, value: stats?.isFile() === true };
    } catch (error: unknown) {
      const reason = String(error);
      return {
        ok: false,
        outcomes: [
          createOutcome.unverified('unverified/unreadable-entry', {
            detail: reason,
            element: candidatePath,
            reason,
          }),
        ],
      };
    }
  });
}
