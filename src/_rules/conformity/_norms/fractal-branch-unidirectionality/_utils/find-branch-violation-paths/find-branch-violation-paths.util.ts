import type {
  TBranchViolationPath,
  TCandidateBranchSource,
  TFindBranchViolationPathsInput,
  TQueueItem,
} from './find-branch-violation-paths.type.js';

import { compareOrdinal } from '../../../../_conformity@shared/_utils/compare-ordinal/index.js';

export function findBranchViolationPaths(
  input: TFindBranchViolationPathsInput
): readonly TBranchViolationPath[] {
  type TExplorationState = {
    readonly queue: TQueueItem[];
    readonly source: TCandidateBranchSource;
    readonly violations: TBranchViolationPath[];
    readonly visited: Set<number>;
  };

  const {
    candidateSources,
    canExpandStartEdge,
    getViolationScope,
    graph,
    isTraversable,
    isViolation,
  } = input;
  const canStartFrom = canExpandStartEdge ?? ((): boolean => true);
  const canTraverse = isTraversable ?? ((): boolean => true);
  const resolveViolationScope =
    getViolationScope ??
    ((sourcePath: string, destinationPath: string): null | string =>
      isViolation !== undefined && isViolation(sourcePath, destinationPath)
        ? destinationPath
        : null);
  const emptyScopes = new Set<string>();

  const sortOutgoingEdges = (vertex: number): readonly number[] => {
    const start = graph.rowOffsets[vertex] ?? 0;
    const end = graph.rowOffsets[vertex + 1] ?? 0;
    const indices: number[] = [];
    for (let index = start; index < end; index += 1) {
      indices.push(index);
    }
    indices.sort((first, second) => {
      const leftEdge = graph.edgeMetadata[first];
      const rightEdge = graph.edgeMetadata[second];
      if (leftEdge === undefined || rightEdge === undefined) {
        return 0;
      }
      const toComparison = compareOrdinal(
        leftEdge.destinationPath,
        rightEdge.destinationPath
      );
      return toComparison === 0
        ? leftEdge.importIndex - rightEdge.importIndex
        : toComparison;
    });
    return indices;
  };

  const exploreStartEdge = (
    edgeIndex: number,
    state: TExplorationState
  ): void => {
    const next = graph.columnTargets[edgeIndex];
    const edge = graph.edgeMetadata[edgeIndex];
    if (
      next === undefined ||
      edge === undefined ||
      !canStartFrom(state.source.path, edge.destinationPath)
    ) {
      return;
    }

    const wasVisited = state.visited.has(next);
    state.visited.add(next);
    const chain = [state.source.path, edge.destinationPath];
    const scope = resolveViolationScope(
      state.source.path,
      edge.destinationPath
    );
    if (scope !== null) {
      state.violations.push({
        chain,
        firstEdge: edge,
        sourcePath: state.source.path,
        targetVertex: next,
      });
    }
    if (wasVisited || !canTraverse(edge.destinationPath)) {
      return;
    }
    state.queue.push({
      chain,
      current: next,
      firstEdge: edge,
      violatedScopes: scope === null ? emptyScopes : new Set([scope]),
    });
  };

  const exploreQueuedEdge = (
    edgeIndex: number,
    parentItem: TQueueItem,
    state: TExplorationState
  ): void => {
    const next = graph.columnTargets[edgeIndex];
    const edge = graph.edgeMetadata[edgeIndex];
    if (next === undefined || edge === undefined || state.visited.has(next)) {
      return;
    }
    state.visited.add(next);
    const chain = [...parentItem.chain, edge.destinationPath];
    const scope = resolveViolationScope(
      state.source.path,
      edge.destinationPath
    );
    const isNewViolation =
      scope !== null && !parentItem.violatedScopes.has(scope);
    if (isNewViolation) {
      state.violations.push({
        chain,
        firstEdge: parentItem.firstEdge,
        sourcePath: state.source.path,
        targetVertex: next,
      });
    }
    if (!canTraverse(edge.destinationPath)) {
      return;
    }
    state.queue.push({
      chain,
      current: next,
      firstEdge: parentItem.firstEdge,
      violatedScopes: isNewViolation
        ? new Set([...parentItem.violatedScopes, scope])
        : parentItem.violatedScopes,
    });
  };

  const exploreBfs = (
    source: TCandidateBranchSource,
    sortedEdges: readonly (readonly number[])[]
  ): readonly TBranchViolationPath[] => {
    const state: TExplorationState = {
      queue: [],
      source,
      violations: [],
      visited: new Set<number>([source.vertex]),
    };
    const sourceOutgoing = sortedEdges[source.vertex] ?? [];
    for (const edgeIndex of sourceOutgoing) {
      exploreStartEdge(edgeIndex, state);
    }
    let head = 0;
    let item = state.queue[head];
    while (item !== undefined) {
      const outgoing = sortedEdges[item.current] ?? [];
      for (const edgeIndex of outgoing) {
        exploreQueuedEdge(edgeIndex, item, state);
      }
      head += 1;
      item = state.queue[head];
    }
    return state.violations;
  };

  const sortedEdges = Array.from({ length: graph.vertexCount }, (_, vertex) =>
    sortOutgoingEdges(vertex)
  );
  const orderedSources = [...candidateSources];
  orderedSources.sort((first, second) =>
    first.depth === second.depth
      ? compareOrdinal(first.path, second.path)
      : second.depth - first.depth
  );

  const allViolations: TBranchViolationPath[] = [];
  for (const source of orderedSources) {
    allViolations.push(...exploreBfs(source, sortedEdges));
  }
  return allViolations;
}
