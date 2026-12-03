import type { TResult } from '../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TBuildInventoryInput,
  TBuildInventoryValue,
} from './build-inventory.type.js';

import { includeExternalTargets } from './_utils/include-external-targets/index.js';
import { listEntries } from './_utils/list-entries/index.js';
import { assembleInventory } from './build-inventory.util.js';

export function buildInventory(
  input: TBuildInventoryInput
): TResult<TBuildInventoryValue> {
  const listed = listEntries(input.baseDirectory, input.origins);
  if (!listed.ok) {
    return { ok: false, outcomes: listed.outcomes };
  }
  const built = assembleInventory(listed.value.entries, input.origins);
  const inventory = includeExternalTargets(
    built.inventory,
    input.config,
    input.baseDirectory,
    input.origins,
    input.overlayPaths
  );
  return {
    ok: true,
    value: {
      inventory,
      inventoryOutcomes: [...listed.value.outcomes, ...built.outcomes],
    },
  };
}
