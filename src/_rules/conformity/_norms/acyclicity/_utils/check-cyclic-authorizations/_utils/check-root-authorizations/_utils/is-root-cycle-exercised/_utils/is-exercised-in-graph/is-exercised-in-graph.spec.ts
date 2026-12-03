import { describe, expect, it } from 'vitest';

import type { TDependencyGraph } from '../../../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { verificationModel } from '../../../../../../../../../_norms@shared/_mocks/verification-model.mock.js';
import { isExercisedInGraph } from './is-exercised-in-graph.util.js';

const buildGraph = (
  edges: readonly (readonly [string, string])[]
): TDependencyGraph => {
  const base = verificationModel().graph;
  return {
    ...base,
    edgeCount: edges.length,
    edgeMetadata: edges.map(([sourcePath, destinationPath], index) => ({
      aliasAlternatives: [],
      aliasUsed: null,
      destinationPath,
      importIndex: index,
      isTypeOnly: false,
      position: { column: 1, line: index + 1 },
      sourcePath,
      specifier: `./${destinationPath}`,
      syntaxKind: 'side-effect-import',
    })),
  };
};

describe('isExercisedInGraph', () => {
  it('returns true when a physical root-node SCC spans all fragments even alongside unexercised nodes and unrelated fragments', () => {
    const nodeToFrag = new Map([
      ['src/a/high.ts', 'src/a'],
      ['src/a/low.ts', 'src/a'],
      ['src/b/main.ts', 'src/b'],
      ['src/b/unused.ts', 'src/b'],
      ['src/c/main.ts', 'src/c'],
      ['src/d/main.ts', 'src/d'],
    ]);

    expect(
      isExercisedInGraph(
        new Set(['src/a', 'src/b', 'src/c']),
        buildGraph([
          ['src/a/high.ts', 'src/missing/node.ts'],
          ['src/missing/node.ts', 'src/a/high.ts'],
          ['src/a/high.ts', 'src/d/main.ts'],
          ['src/d/main.ts', 'src/a/low.ts'],
          ['src/a/high.ts', 'src/a/low.ts'],
          ['src/a/low.ts', 'src/a/high.ts'],
          ['src/a/high.ts', 'src/b/main.ts'],
          ['src/b/main.ts', 'src/c/main.ts'],
          ['src/c/main.ts', 'src/a/low.ts'],
        ]),
        nodeToFrag
      )
    ).toBe(true);
  });

  it('returns false when cycles rely on fragments outside fragmentSet or stay local', () => {
    const nodeToFrag = new Map([
      ['src/a/high.ts', 'src/a'],
      ['src/a/low.ts', 'src/a'],
      ['src/b/main.ts', 'src/b'],
      ['src/c/main.ts', 'src/c'],
      ['src/d/main.ts', 'src/d'],
    ]);

    expect(
      isExercisedInGraph(
        new Set(['src/a', 'src/b', 'src/c']),
        buildGraph([
          ['src/a/high.ts', 'src/a/low.ts'],
          ['src/a/low.ts', 'src/a/high.ts'],
          ['src/a/high.ts', 'src/d/main.ts'],
          ['src/d/main.ts', 'src/b/main.ts'],
          ['src/b/main.ts', 'src/c/main.ts'],
          ['src/c/main.ts', 'src/a/low.ts'],
        ]),
        nodeToFrag
      )
    ).toBe(false);

    expect(
      isExercisedInGraph(
        new Set(['src/a', 'src/b']),
        buildGraph([['src/a/high.ts', 'src/b/main.ts']]),
        new Map([['src/a/high.ts', 'src/a']])
      )
    ).toBe(false);
  });
});
