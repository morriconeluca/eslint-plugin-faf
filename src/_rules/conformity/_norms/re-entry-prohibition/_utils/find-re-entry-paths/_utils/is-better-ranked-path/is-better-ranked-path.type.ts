import type { TSourceLocation } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';

/**
 * Comparable path record used for deterministic tie-breaking across queue states and candidates.
 */
export type TRankedPath = {
  /**
   * Sequence of relative POSIX file paths traversed so far.
   */
  readonly chain: readonly string[];

  /**
   * Cumulative edge count along this reachability traversal.
   */
  readonly distance: number;

  /**
   * Zero-based index of the initiating import in the root source module.
   */
  readonly importIndex: number;

  /**
   * Source coordinates of the initiating import in the root source module.
   */
  readonly position: TSourceLocation;

  /**
   * Verbatim module specifier of the initiating import in the root source module.
   */
  readonly specifier: string;
};
