import type {
  TEdgeMetadata,
  TVerificationModel,
} from '../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TDependencyGraphIndex } from './build-dependency-graph-index.type.js';

import { compareOrdinal } from '../../../../../../_conformity@shared/_utils/compare-ordinal/index.js';

export function buildDependencyGraphIndex(
  model: TVerificationModel
): TDependencyGraphIndex {
  type TLogicalNodeInfo = {
    readonly index: number;
    readonly treeOrigin: string;
  };

  const collectLogicalNodes = (): {
    readonly logicalPaths: readonly string[];
    readonly treeOriginByPath: ReadonlyMap<string, string>;
  } => {
    const paths: string[] = [];
    const treeOriginByPath = new Map<string, string>();
    const fileItems = model.basis.inventory.items.filter(
      (item) => item.kind === 'file' && item.treeOrigin !== null
    );
    for (const item of fileItems) {
      const classification = model.taxonomy.byItemId.get(item.id);
      const isExcluded =
        classification === undefined ||
        classification.nodeKind === null ||
        classification.nodeKind === 'foreign-node';
      if (isExcluded || item.treeOrigin === null) {
        continue;
      }

      paths.push(item.path);
      treeOriginByPath.set(item.path, item.treeOrigin);
    }
    const sorted = [...paths];
    sorted.sort(compareOrdinal);
    return { logicalPaths: sorted, treeOriginByPath };
  };

  const { logicalPaths, treeOriginByPath } = collectLogicalNodes();
  const nodeCount = logicalPaths.length;

  const nodeInfoByPath = new Map<string, TLogicalNodeInfo>();
  for (const [index, logicalPath] of logicalPaths.entries()) {
    nodeInfoByPath.set(logicalPath, {
      index,
      treeOrigin: treeOriginByPath.get(logicalPath) ?? '',
    });
  }

  const adjacency: number[][] = Array.from({ length: nodeCount }, () => []);
  const selfLoopSet = new Set<number>();
  const edgeBySourceAndDestination = new Map<string, TEdgeMetadata>();

  for (const edge of model.graph.edgeMetadata) {
    const sourceInfo = nodeInfoByPath.get(edge.sourcePath);
    const targetInfo = nodeInfoByPath.get(edge.destinationPath);
    if (
      sourceInfo === undefined ||
      targetInfo === undefined ||
      sourceInfo.treeOrigin !== targetInfo.treeOrigin
    ) {
      continue;
    }
    const key = `${edge.sourcePath}\0${edge.destinationPath}`;
    if (!edgeBySourceAndDestination.has(key)) {
      edgeBySourceAndDestination.set(key, edge);
    }
    if (sourceInfo.index === targetInfo.index) {
      selfLoopSet.add(sourceInfo.index);
    } else {
      adjacency[sourceInfo.index]?.push(targetInfo.index);
    }
  }

  const cleanAdjacency = adjacency.map((row) => {
    const sorted = [...row];
    sorted.sort((leftNeighbor, rightNeighbor) => leftNeighbor - rightNeighbor);
    const deduped: number[] = [];
    for (const neighbor of sorted) {
      if (deduped.at(-1) !== neighbor) {
        deduped.push(neighbor);
      }
    }
    return deduped;
  });

  return {
    adjacency: cleanAdjacency,
    edgeBySourceAndDestination,
    logicalPaths,
    nodeCount,
    selfLoopSet,
  };
}
