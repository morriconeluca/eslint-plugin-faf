import type {
  TEffectiveRootFragment,
  TEffectiveTree,
} from '../../../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { compareOrdinal } from '../../../../../../../../../../_conformity@shared/_utils/compare-ordinal/index.js';

export function collectRootNodes(trees: readonly TEffectiveTree[]): {
  readonly allRootFragments: readonly TEffectiveRootFragment[];
  readonly fragmentPaths: readonly string[];
  readonly nodePaths: readonly string[];
  readonly nodeToFragmentPath: ReadonlyMap<string, string>;
  readonly nodeToIndex: ReadonlyMap<string, number>;
} {
  const allRootFragments: TEffectiveRootFragment[] = [];
  const queue = trees.flatMap((tree) => tree.rootFragments);
  let current = queue.shift();
  while (current !== undefined) {
    allRootFragments.push(current);
    queue.push(...current.subRootFragments);
    current = queue.shift();
  }

  const fragmentPaths = [
    ...new Set(allRootFragments.map((rootFragment) => rootFragment.path)),
  ];
  fragmentPaths.sort(compareOrdinal);

  const nodeToFragmentPath = new Map<string, string>();
  const rawNodePaths: string[] = [];
  for (const rootFragment of allRootFragments) {
    for (const rootNode of rootFragment.rootNodes) {
      const nodePath =
        rootFragment.path === '.'
          ? rootNode.name
          : `${rootFragment.path}/${rootNode.name}`;
      if (!nodeToFragmentPath.has(nodePath)) {
        rawNodePaths.push(nodePath);
      }
      nodeToFragmentPath.set(nodePath, rootFragment.path);
    }
  }

  rawNodePaths.sort(compareOrdinal);
  const nodeToIndex = new Map<string, number>();
  for (const [index, nodePath] of rawNodePaths.entries()) {
    nodeToIndex.set(nodePath, index);
  }

  return {
    allRootFragments,
    fragmentPaths,
    nodePaths: rawNodePaths,
    nodeToFragmentPath,
    nodeToIndex,
  };
}
