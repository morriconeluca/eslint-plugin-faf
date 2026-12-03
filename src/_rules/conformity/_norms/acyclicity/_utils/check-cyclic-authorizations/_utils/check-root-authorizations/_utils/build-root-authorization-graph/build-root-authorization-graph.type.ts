import type { TEffectiveRootFragment } from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';

/**
 * Indexed graph of authorized dependency edges between root nodes across root fragments.
 */
export type TRootAuthorizationGraph = {
  /**
   * Adjacency list mapping root node index to target root node indices.
   */
  readonly adjacency: readonly (readonly number[])[];

  /**
   * Complete flat sequence of all effective root fragments across trees.
   */
  readonly allRootFragments: readonly TEffectiveRootFragment[];

  /**
   * Total number of indexed root fragments.
   */
  readonly fragmentCount: number;

  /**
   * Ordered sequence of all unique root fragment directory paths.
   */
  readonly fragmentPaths: readonly string[];

  /**
   * Total number of indexed root nodes across all root fragments.
   */
  readonly nodeCount: number;

  /**
   * Ordered sequence of all unique root node POSIX paths.
   */
  readonly nodePaths: readonly string[];

  /**
   * Lookup translating full root node file path to owning root fragment path.
   */
  readonly nodeToFragmentPath: ReadonlyMap<string, string>;
};
