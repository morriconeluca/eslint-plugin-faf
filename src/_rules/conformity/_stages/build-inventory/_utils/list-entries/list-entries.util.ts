import path from 'node:path';

import type {
  TOutcome,
  TResult,
} from '../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TRawInventoryEntry } from '../../../../_conformity@shared/_types/verification-model.type.js';
import type { TListEntriesValue } from './list-entries.type.js';

import { scanTreeOrigin } from './_utils/scan-tree-origin/index.js';

export function listEntries(
  baseDirectory: string,
  origins: readonly string[]
): TResult<TListEntriesValue> {
  const resolvedBase = path.resolve(baseDirectory);
  const entries: TRawInventoryEntry[] = [];
  const outcomes: TOutcome[] = [];

  for (const rawOrigin of origins) {
    const scanResult = scanTreeOrigin(rawOrigin, resolvedBase);
    for (const outcome of scanResult.outcomes) {
      outcomes.push(outcome);
    }
    for (const entry of scanResult.entries) {
      entries.push(entry);
    }
  }

  const hasBlockingOutcome = outcomes.some(
    (outcome) => outcome.constraint !== 'unverified/unreadable-entry'
  );

  return hasBlockingOutcome
    ? { ok: false, outcomes }
    : { ok: true, value: { entries, outcomes } };
}
