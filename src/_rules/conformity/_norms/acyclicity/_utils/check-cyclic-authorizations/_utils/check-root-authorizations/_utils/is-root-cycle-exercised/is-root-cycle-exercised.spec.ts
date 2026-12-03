import { describe, expect, it } from 'vitest';

import type { TAcyclicityOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TDependencyGraph } from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { verificationModel } from '../../../../../../../_norms@shared/_mocks/verification-model.mock.js';
import { isRootCycleExercised } from './is-root-cycle-exercised.util.js';

const buildGraphWithEdges = (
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

describe('isRootCycleExercised', () => {
  it('detects exercised root cycle from dependencyCycles fallback', () => {
    const cycleOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/dependency-cycle',
      {
        cycle: [['src/a/main.ts', 'src/b/main.ts', 'src/a/main.ts']],
        element: 'src/a/main.ts',
      }
    );
    const nodeToFrag = new Map([
      ['src/a/main.ts', 'src/a'],
      ['src/b/main.ts', 'src/b'],
    ]);
    expect(
      isRootCycleExercised(['src/a', 'src/b'], [cycleOutcome], nodeToFrag)
    ).toBe(true);
  });

  it('returns false when nodes belong to irrelevant or unmapped fragments, single fragment, or partial SCC', () => {
    const cycleOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/dependency-cycle',
      {
        cycle: [['src/a/main.ts', 'src/other.ts', 'src/a/main.ts']],
        element: 'src/a/main.ts',
      }
    );
    const nodeToFrag = new Map([
      ['src/a/main.ts', 'src/a'],
      ['src/b/main.ts', 'src/b'],
      ['src/c/main.ts', 'src/c'],
      ['src/other.ts', 'src/other'],
    ]);
    expect(
      isRootCycleExercised(['src/a', 'src/b'], [cycleOutcome], nodeToFrag)
    ).toBe(false);
    expect(isRootCycleExercised(['src/a'], [cycleOutcome], nodeToFrag)).toBe(
      false
    );

    const partialOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/dependency-cycle',
      {
        cycle: [['src/a/main.ts', 'src/b/main.ts', 'src/a/main.ts']],
        element: 'src/a/main.ts',
      }
    );
    expect(
      isRootCycleExercised(
        ['src/a', 'src/b', 'src/c'],
        [partialOutcome],
        nodeToFrag
      )
    ).toBe(false);

    const emptyOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/dependency-cycle',
      {
        cycle: [],
        element: 'src/a/main.ts',
      }
    );
    expect(
      isRootCycleExercised(['src/a', 'src/b'], [emptyOutcome], nodeToFrag)
    ).toBe(false);
  });

  it('checks physical root node cycles directly in model.graph so a local 2-cycle does not mask a cross-fragment 3-cycle', () => {
    const nodeToFrag = new Map([
      ['src/a/high.ts', 'src/a'],
      ['src/a/low.ts', 'src/a'],
      ['src/b/main.ts', 'src/b'],
      ['src/c/main.ts', 'src/c'],
    ]);

    const graphWithLocalAndThreeWayCycle = buildGraphWithEdges([
      ['src/a/high.ts', 'src/a/low.ts'],
      ['src/a/low.ts', 'src/a/high.ts'],
      ['src/a/high.ts', 'src/b/main.ts'],
      ['src/b/main.ts', 'src/c/main.ts'],
      ['src/c/main.ts', 'src/a/low.ts'],
    ]);

    expect(
      isRootCycleExercised(
        ['src/a', 'src/b', 'src/c'],
        [],
        nodeToFrag,
        graphWithLocalAndThreeWayCycle
      )
    ).toBe(true);

    const graphWithOnlyLocalCycle = buildGraphWithEdges([
      ['src/a/high.ts', 'src/a/low.ts'],
      ['src/a/low.ts', 'src/a/high.ts'],
      ['src/a/high.ts', 'src/b/main.ts'],
    ]);

    expect(
      isRootCycleExercised(
        ['src/a', 'src/b', 'src/c'],
        [],
        nodeToFrag,
        graphWithOnlyLocalCycle
      )
    ).toBe(false);

    const singleMappedNodeGraph = buildGraphWithEdges([
      ['src/other/x.ts', 'src/other/y.ts'],
    ]);
    expect(
      isRootCycleExercised(
        ['src/a', 'src/b'],
        [],
        new Map([['src/a/high.ts', 'src/a']]),
        singleMappedNodeGraph
      )
    ).toBe(false);
  });
});
