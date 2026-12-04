import type { TOutcome } from '../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TRawInventoryEntry } from '../../../../_conformity@shared/_types/verification-model.type.js';

/**
 * Raw entries and non-blocking entry-level outcomes collected while scanning tree origins.
 */
export type TListEntriesValue = {
  /**
   * Raw file system entries discovered across all scanned tree origins.
   */
  readonly entries: readonly TRawInventoryEntry[];

  /**
   * Non-blocking unverified outcomes on individual child entries within accessible origins.
   */
  readonly outcomes: readonly TOutcome[];
};
