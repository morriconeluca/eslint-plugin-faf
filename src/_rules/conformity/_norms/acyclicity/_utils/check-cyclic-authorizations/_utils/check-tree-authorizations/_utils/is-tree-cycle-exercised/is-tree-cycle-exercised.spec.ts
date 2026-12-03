import { describe, expect, it } from 'vitest';

import type { TAcyclicityOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';

import { createOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { isTreeCycleExercised } from './is-tree-cycle-exercised.util.js';

describe('isTreeCycleExercised', () => {
  it('detects exercised tree cycle when cycle has 2 or more origin trees from sources only', () => {
    const cycleOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/inter-tree-cycle',
      {
        cycle: [
          ['a/source.ts', 'external/x.ts'],
          ['b/source.ts', 'external/y.ts'],
        ],
        element: 'a/source.ts',
      }
    );
    const fileToTree = new Map([
      ['a/source.ts', 'a'],
      ['b/source.ts', 'b'],
    ]);
    expect(isTreeCycleExercised(['a', 'b'], [cycleOutcome], fileToTree)).toBe(
      true
    );
  });

  it('detects exercised tree cycle when cycle has 2 or more origin trees from destinations only', () => {
    const cycleOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/inter-tree-cycle',
      {
        cycle: [
          ['external/x.ts', 'external/mid1.ts', 'a/target.ts'],
          ['external/y.ts', 'external/mid2.ts', 'b/target.ts'],
        ],
        element: 'external/x.ts',
      }
    );
    const fileToTree = new Map([
      ['a/target.ts', 'a'],
      ['b/target.ts', 'b'],
    ]);
    expect(isTreeCycleExercised(['a', 'b'], [cycleOutcome], fileToTree)).toBe(
      true
    );
  });

  it('rejects cycles when each outcome touches only 1 tree from originSet even if all origins appear separately', () => {
    const cycleA: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/inter-tree-cycle',
      {
        cycle: [
          ['a/source.ts', 'ext.ts', 'other/target.ts'],
          ['other/source.ts', 'ext.ts', 'a/target.ts'],
        ],
        element: 'a/source.ts',
      }
    );
    const cycleB: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/inter-tree-cycle',
      {
        cycle: [
          ['b/source.ts', 'ext.ts', 'other2/target.ts'],
          ['other2/source.ts', 'ext.ts', 'b/target.ts'],
        ],
        element: 'b/source.ts',
      }
    );
    const fileToTree = new Map([
      ['a/source.ts', 'a'],
      ['a/target.ts', 'a'],
      ['b/source.ts', 'b'],
      ['b/target.ts', 'b'],
      ['other2/source.ts', 'other2'],
      ['other2/target.ts', 'other2'],
      ['other/source.ts', 'other'],
      ['other/target.ts', 'other'],
    ]);
    expect(isTreeCycleExercised(['a', 'b'], [cycleA, cycleB], fileToTree)).toBe(
      false
    );
    expect(isTreeCycleExercised(['a'], [cycleA], fileToTree)).toBe(false);
  });

  it('returns false when no cycles exist or segments empty or endpoints unmapped', () => {
    expect(isTreeCycleExercised(['a', 'b'], [], new Map())).toBe(false);

    const emptySegmentOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/inter-tree-cycle',
      {
        cycle: [[]],
        element: 'a/source.ts',
      }
    );
    expect(
      isTreeCycleExercised(['a', 'b'], [emptySegmentOutcome], new Map())
    ).toBe(false);

    const unmappedSegmentOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/inter-tree-cycle',
      {
        cycle: [['unmapped/a.ts', 'ext.ts', 'unmapped/b.ts']],
        element: 'unmapped/a.ts',
      }
    );
    expect(
      isTreeCycleExercised(['a', 'b'], [unmappedSegmentOutcome], new Map())
    ).toBe(false);
  });

  it('returns false when only a subset of the SCC origins is covered by physical cycles', () => {
    const cycleOutcome: TAcyclicityOutcome = createOutcome.acyclicity(
      'acyclicity/inter-tree-cycle',
      {
        cycle: [
          ['a/source.ts', 'b/target.ts'],
          ['b/source.ts', 'a/target.ts'],
        ],
        element: 'a/source.ts',
      }
    );
    const fileToTree = new Map([
      ['a/source.ts', 'a'],
      ['a/target.ts', 'a'],
      ['b/source.ts', 'b'],
      ['b/target.ts', 'b'],
      ['c/source.ts', 'c'],
      ['c/target.ts', 'c'],
    ]);
    expect(
      isTreeCycleExercised(['a', 'b', 'c'], [cycleOutcome], fileToTree)
    ).toBe(false);
  });
});
