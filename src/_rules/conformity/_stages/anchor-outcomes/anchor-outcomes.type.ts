import type { TOutcome } from '../../../../_src@shared/_utils/create-outcome/index.js';
import type { TAnchoredOutcome } from '../../_conformity@shared/_types/anchored-outcome.type.js';
import type {
  TInventory,
  TTaxonomyModel,
} from '../../_conformity@shared/_types/verification-model.type.js';

/**
 * Inputs of the deterministic anchoring projection.
 */
export type TAnchorOutcomesInput = {
  /**
   * Absolute directory that hosts faf.config.ts.
   */
  readonly baseDirectory: string;

  /**
   * Absolute path of faf.config.ts.
   */
  readonly configPath: string;

  /**
   * Inventory used to locate elements, absent when listing did not run.
   */
  readonly inventory?: TInventory;

  /**
   * Taxonomy model used to prefer a Fragment Master, absent before classification.
   */
  readonly model?: TTaxonomyModel;

  /**
   * Outcomes produced by the stages that ran.
   */
  readonly outcomes: readonly TOutcome[];
};

/**
 * Outcomes ordered stably and indexed by absolute anchor path.
 */
export type TAnchorOutcomesResult = {
  /**
   * Outcomes grouped by anchor path, preserving the stable order.
   */
  readonly byFile: ReadonlyMap<string, readonly TAnchoredOutcome[]>;

  /**
   * Anchored outcomes in stable order.
   */
  readonly outcomes: readonly TAnchoredOutcome[];
};
