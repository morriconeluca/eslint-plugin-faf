import { describe, expect, it } from 'vitest';

import type { TTransition } from './find-re-entry-paths.type.js';

import { findReEntryPaths } from './find-re-entry-paths.util.js';

const buildTransitions = (
  entries: readonly (readonly [string, TTransition])[]
): ReadonlyMap<string, readonly TTransition[]> => {
  const map = new Map<string, TTransition[]>();
  for (const [source, transition] of entries) {
    const list = map.get(source);
    if (list === undefined) {
      map.set(source, [transition]);
    } else {
      list.push(transition);
    }
  }
  return map;
};

const extension = (
  chain: readonly string[],
  options: {
    readonly column?: number;
    readonly importIndex?: number;
    readonly line?: number;
    readonly specifier?: string;
  } = {}
): readonly [string, TTransition] => [
  chain[0] ?? '',
  {
    chain,
    destinationPath: chain.at(-1) ?? '',
    hasExternal: true,
    importIndex: options.importIndex ?? 0,
    position: { column: options.column ?? 1, line: options.line ?? 1 },
    specifier: options.specifier ?? '../x.js',
    weight: chain.length - 1,
  },
];

const edge = (from: string, to: string): readonly [string, TTransition] => [
  from,
  {
    chain: [from, to],
    destinationPath: to,
    hasExternal: false,
    importIndex: 0,
    position: { column: 1, line: 1 },
    specifier: `./${to}.js`,
    weight: 1,
  },
];

const isTreeA = (path: string): boolean => path.startsWith('a/');

const runParallelReEntry = (
  first: readonly [string, TTransition],
  second: readonly [string, TTransition],
  isReversed: boolean
) =>
  findReEntryPaths({
    candidateSources: ['a/start.ts'],
    isTargetTree: isTreeA,
    transitionsBySource: buildTransitions([
      ...(isReversed ? [second, first] : [first, second]),
      edge('b/mid.ts', 'a/end.ts'),
    ]),
  });

describe('findReEntryPaths', () => {
  it('returns empty array when there are no candidate sources', () => {
    expect(
      findReEntryPaths({
        candidateSources: [],
        isTargetTree: isTreeA,
        transitionsBySource: new Map(),
      })
    ).toEqual([]);
  });

  it('detects direct re-entry through one or multiple external files', () => {
    const matches = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'y.ts', 'a/end.ts']),
      ]),
    });

    expect(matches).toEqual([
      {
        candidate: {
          chain: ['a/start.ts', 'x.ts', 'y.ts', 'a/end.ts'],
          destination: 'a/end.ts',
          distance: 3,
          importIndex: 0,
          position: { column: 1, line: 1 },
          specifier: '../x.js',
        },
        sourcePath: 'a/start.ts',
      },
    ]);
  });

  it('detects re-entry traversing another tree via crossings and internal graph edges', () => {
    const matches = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'b/entry.ts']),
        edge('b/entry.ts', 'b/exit.ts'),
        extension(['b/exit.ts', 'y.ts', 'a/end.ts']),
      ]),
    });

    expect(matches).toHaveLength(1);
    expect(matches[0]?.candidate.distance).toBe(5);
    expect(matches[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'x.ts',
      'b/entry.ts',
      'b/exit.ts',
      'y.ts',
      'a/end.ts',
    ]);
  });

  it('detects re-entry combining graph edge and crossing in either order', () => {
    const edgeThenExtension = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        edge('a/start.ts', 'b/mid.ts'),
        extension(['b/mid.ts', 'x.ts', 'a/end.ts']),
      ]),
    });
    expect(edgeThenExtension[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'b/mid.ts',
      'x.ts',
      'a/end.ts',
    ]);

    const extensionThenEdge = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'b/mid.ts']),
        edge('b/mid.ts', 'a/end.ts'),
      ]),
    });
    expect(extensionThenEdge[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'x.ts',
      'b/mid.ts',
      'a/end.ts',
    ]);
  });

  it('ignores pure inter-tree paths without any external crossing', () => {
    const matches = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        edge('a/start.ts', 'a/local.ts'),
        edge('a/start.ts', 'b/mid.ts'),
        edge('b/mid.ts', 'a/end.ts'),
      ]),
    });

    expect(matches).toEqual([]);
  });

  it('selects the shortest path and breaks ties by chain, position, importIndex, and specifier', () => {
    const byDistance = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'a1.ts', 'a2.ts', 'a/end.ts'], {
          importIndex: 0,
          line: 1,
          specifier: '../long.js',
        }),
        extension(['a/start.ts', 'z1.ts', 'a/end.ts'], {
          importIndex: 5,
          line: 9,
          specifier: '../short.js',
        }),
      ]),
    });
    expect(byDistance[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'z1.ts',
      'a/end.ts',
    ]);

    const byDistanceReverse = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'z1.ts', 'a/end.ts'], {
          importIndex: 5,
          line: 9,
          specifier: '../short.js',
        }),
        extension(['a/start.ts', 'a1.ts', 'a2.ts', 'a/end.ts'], {
          importIndex: 0,
          line: 1,
          specifier: '../long.js',
        }),
      ]),
    });
    expect(byDistanceReverse[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'z1.ts',
      'a/end.ts',
    ]);

    const byChain = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'same.ts', 'beta.ts', 'a/end.ts']),
        extension(['a/start.ts', 'same.ts', 'alpha.ts', 'a/end.ts']),
      ]),
    });
    expect(byChain[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'same.ts',
      'alpha.ts',
      'a/end.ts',
    ]);

    const byChainAlreadyBest = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'same.ts', 'alpha.ts', 'a/end.ts']),
        extension(['a/start.ts', 'same.ts', 'beta.ts', 'a/end.ts']),
      ]),
    });
    expect(byChainAlreadyBest[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'same.ts',
      'alpha.ts',
      'a/end.ts',
    ]);

    const byPosition = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { column: 9, line: 5 }),
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { column: 2, line: 2 }),
      ]),
    });
    expect(byPosition[0]?.candidate.position).toEqual({ column: 2, line: 2 });

    const byPositionColumn = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { column: 9, line: 2 }),
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { column: 3, line: 2 }),
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { column: 5, line: 2 }),
      ]),
    });
    expect(byPositionColumn[0]?.candidate.position).toEqual({
      column: 3,
      line: 2,
    });

    const byImportIndex = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { importIndex: 2 }),
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { importIndex: 1 }),
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { importIndex: 3 }),
      ]),
    });
    expect(byImportIndex[0]?.candidate.importIndex).toBe(1);

    const bySpecifier = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { specifier: '../b.js' }),
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { specifier: '../a.js' }),
      ]),
    });
    expect(bySpecifier[0]?.candidate.specifier).toBe('../a.js');

    const bySpecifierAlreadyBest = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { specifier: '../a.js' }),
        extension(['a/start.ts', 'x.ts', 'a/end.ts'], { specifier: '../b.js' }),
      ]),
    });
    expect(bySpecifierAlreadyBest[0]?.candidate.specifier).toBe('../a.js');
  });

  it('handles cycles and prunes dominated external and non-external states', () => {
    const cyclic = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'b/one.ts']),
        edge('b/one.ts', 'b/two.ts'),
        edge('b/two.ts', 'b/one.ts'),
        extension(['b/two.ts', 'y.ts', 'a/end.ts']),
      ]),
    });
    expect(cyclic[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'x.ts',
      'b/one.ts',
      'b/two.ts',
      'y.ts',
      'a/end.ts',
    ]);

    const prunedNonExternal = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        edge('a/start.ts', 'b/one.ts'),
        edge('b/one.ts', 'b/end.ts'),
        edge('b/one.ts', 'b/loop.ts'),
        edge('b/loop.ts', 'b/end.ts'),
        extension(['b/end.ts', 'x.ts', 'a/target.ts']),
      ]),
    });
    expect(prunedNonExternal[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'b/one.ts',
      'b/end.ts',
      'x.ts',
      'a/target.ts',
    ]);

    const prunedExternal = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x1.ts', 'b/mid.ts'], { importIndex: 0 }),
        extension(['a/start.ts', 'x2.ts', 'b/entry.ts'], { importIndex: 1 }),
        edge('b/entry.ts', 'b/mid.ts'),
        extension(['b/mid.ts', 'y.ts', 'a/target.ts']),
      ]),
    });
    expect(prunedExternal[0]?.candidate.chain).toEqual([
      'a/start.ts',
      'x1.ts',
      'b/mid.ts',
      'y.ts',
      'a/target.ts',
    ]);
  });

  it('orders priority queue states by distance then chain comparison', () => {
    const byDistance = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'a2.ts', 'a3.ts', 'b/slow.ts'], {
          importIndex: 0,
        }),
        extension(['a/start.ts', 'z1.ts', 'b/quick.ts'], { importIndex: 1 }),
        extension(['b/quick.ts', 'y1.ts', 'a/target-quick.ts']),
        extension(['b/slow.ts', 'y2.ts', 'a/target-slow.ts']),
      ]),
    });
    expect(byDistance.map((match) => match.candidate.destination)).toEqual([
      'a/target-quick.ts',
      'a/target-slow.ts',
    ]);

    const byChainOrder = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'b/beta.ts'], { importIndex: 0 }),
        extension(['a/start.ts', 'x.ts', 'b/alpha.ts'], { importIndex: 1 }),
        edge('b/beta.ts', 'a/target-beta.ts'),
        edge('b/alpha.ts', 'a/target-alpha.ts'),
      ]),
    });
    expect(byChainOrder.map((match) => match.candidate.destination)).toEqual([
      'a/target-alpha.ts',
      'a/target-beta.ts',
    ]);

    const byChainOrderPreserved = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'b/alpha.ts'], { importIndex: 0 }),
        extension(['a/start.ts', 'x.ts', 'b/beta.ts'], { importIndex: 1 }),
        edge('b/alpha.ts', 'a/target-alpha.ts'),
        edge('b/beta.ts', 'a/target-beta.ts'),
      ]),
    });
    expect(
      byChainOrderPreserved.map((match) => match.candidate.destination)
    ).toEqual(['a/target-alpha.ts', 'a/target-beta.ts']);

    const byPrefixChainLengths = findReEntryPaths({
      candidateSources: ['a/start.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        [
          'a/start.ts',
          {
            chain: ['a/start.ts', 'x.ts', 'b/mid.ts', 'b/long.ts'],
            destinationPath: 'b/long.ts',
            hasExternal: true,
            importIndex: 0,
            position: { column: 1, line: 1 },
            specifier: '../x.js',
            weight: 2,
          },
        ],
        [
          'a/start.ts',
          {
            chain: ['a/start.ts', 'x.ts', 'b/mid.ts'],
            destinationPath: 'b/short.ts',
            hasExternal: true,
            importIndex: 1,
            position: { column: 1, line: 1 },
            specifier: '../x.js',
            weight: 2,
          },
        ],
        edge('b/long.ts', 'a/target-long.ts'),
        edge('b/short.ts', 'a/target-short.ts'),
      ]),
    });
    expect(
      byPrefixChainLengths.map((match) => match.candidate.destination)
    ).toEqual(['a/target-long.ts', 'a/target-short.ts']);

    const equalStateQueue = findReEntryPaths({
      candidateSources: ['a/start.ts', 'a/no-transitions.ts'],
      isTargetTree: isTreeA,
      transitionsBySource: buildTransitions([
        extension(['a/start.ts', 'x.ts', 'b/quick.ts'], { importIndex: 1 }),
        extension(['a/start.ts', 'x.ts', 'b/quick.ts'], { importIndex: 2 }),
        extension(['a/start.ts', 'x2.ts', 'x3.ts', 'b/slow.ts'], {
          importIndex: 3,
        }),
        edge('a/start.ts', 'b/alt1.ts'),
        edge('b/alt1.ts', 'b/mid.ts'),
        edge('a/start.ts', 'b/alt2.ts'),
        edge('b/alt2.ts', 'b/mid.ts'),
        extension(['b/quick.ts', 'y.ts', 'a/target-quick.ts']),
        extension(['b/slow.ts', 'y.ts', 'a/target-slow.ts']),
        extension(['b/mid.ts', 'y.ts', 'a/target-mid.ts']),
      ]),
    });
    expect(equalStateQueue.map((match) => match.candidate.destination)).toEqual(
      ['a/target-mid.ts', 'a/target-quick.ts', 'a/target-slow.ts']
    );
    expect(equalStateQueue[1]?.candidate.importIndex).toBe(1);
  });

  it('breaks intermediate priority-queue ties deterministically by position, importIndex, and specifier under edge permutation', () => {
    const positionFirst = extension(['a/start.ts', 'x.ts', 'b/mid.ts'], {
      importIndex: 0,
      line: 5,
      specifier: '../a.js',
    });
    const positionSecond = extension(['a/start.ts', 'x.ts', 'b/mid.ts'], {
      importIndex: 1,
      line: 2,
      specifier: '../b.js',
    });
    expect(runParallelReEntry(positionFirst, positionSecond, false)).toEqual(
      runParallelReEntry(positionFirst, positionSecond, true)
    );
    expect(
      runParallelReEntry(positionFirst, positionSecond, false)[0]?.candidate
        .position
    ).toEqual({ column: 1, line: 2 });

    const indexFirst = extension(['a/start.ts', 'x.ts', 'b/mid.ts'], {
      importIndex: 2,
      line: 1,
      specifier: '../a.js',
    });
    const indexSecond = extension(['a/start.ts', 'x.ts', 'b/mid.ts'], {
      importIndex: 1,
      line: 1,
      specifier: '../b.js',
    });
    expect(runParallelReEntry(indexFirst, indexSecond, false)).toEqual(
      runParallelReEntry(indexFirst, indexSecond, true)
    );
    expect(
      runParallelReEntry(indexFirst, indexSecond, false)[0]?.candidate
        .importIndex
    ).toBe(1);

    const specifierFirst = extension(['a/start.ts', 'x.ts', 'b/mid.ts'], {
      importIndex: 0,
      line: 1,
      specifier: '../z.js',
    });
    const specifierSecond = extension(['a/start.ts', 'x.ts', 'b/mid.ts'], {
      importIndex: 0,
      line: 1,
      specifier: '../a.js',
    });
    expect(runParallelReEntry(specifierFirst, specifierSecond, false)).toEqual(
      runParallelReEntry(specifierFirst, specifierSecond, true)
    );
    expect(
      runParallelReEntry(specifierFirst, specifierSecond, false)[0]?.candidate
        .specifier
    ).toBe('../a.js');
  });
});
