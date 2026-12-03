import { buildTransposeGraph } from './_utils/build-transpose-graph/index.js';
import { computeFinishStack } from './_utils/compute-finish-stack/index.js';

export function computeSccs(
  nodeCount: number,
  adjacency: readonly (readonly number[])[]
): readonly (readonly number[])[] {
  const finishStack = computeFinishStack(nodeCount, adjacency);
  const revAdjacency = buildTransposeGraph(nodeCount, adjacency);
  const visited = new Uint8Array(nodeCount);
  const sccs: (readonly number[])[] = [];

  const collectComponent = (root: number): readonly number[] => {
    const component: number[] = [];
    const stack = [root];
    visited[root] = 1;

    let current = stack.pop();
    while (current !== undefined) {
      component.push(current);
      const neighbors = revAdjacency.slice(current, current + 1).flat();
      for (const neighbor of neighbors) {
        if (visited[neighbor] !== 0) {
          continue;
        }

        visited[neighbor] = 1;
        stack.push(neighbor);
      }
      current = stack.pop();
    }

    component.sort((left, right) => left - right);
    return component;
  };

  for (let index = finishStack.length - 1; index >= 0; index -= 1) {
    const root = finishStack[index];
    if (root !== undefined && visited[root] === 0) {
      sccs.push(collectComponent(root));
    }
  }

  return sccs;
}
