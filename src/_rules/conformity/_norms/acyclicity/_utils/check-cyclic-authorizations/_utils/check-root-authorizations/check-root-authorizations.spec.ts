import { describe, expect, it } from 'vitest';

import type { TAcyclicityOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TEffectiveRootFragment,
  TEffectiveTree,
  TVerificationModel,
} from '../../../../../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { verificationModel } from '../../../../../_norms@shared/_mocks/verification-model.mock.js';
import { checkRootAuthorizations } from './check-root-authorizations.util.js';

const createTreeDeclaration = (
  rootFragments: readonly TEffectiveRootFragment[]
): TEffectiveTree => ({
  catalog: {
    categoryToRole: new Map(),
    extensionToRole: new Map(),
    roles: [],
    subGraphRoles: [],
    topRank: 0,
  },
  externalDependencyPairs: [],
  foreignDomains: [],
  foreignNodes: { families: [], individualPaths: [] },
  horizontalHierarchies: [],
  horizontalHierarchyModels: [],
  mimeticPathStructures: [],
  originKind: 'root-fragment',
  originPath: 'src',
  publicRootNodes: [],
  rootFragments,
  treeDependencyPairs: [],
});

const createGraphEdges = (edges: readonly (readonly [string, string])[]) =>
  edges.map(([sourcePath, destinationPath], index) => ({
    aliasAlternatives: [],
    aliasUsed: null,
    destinationPath,
    importIndex: index,
    isTypeOnly: false,
    position: { column: 1, line: index + 1 },
    sourcePath,
    specifier: `./${destinationPath}`,
    syntaxKind: 'side-effect-import' as const,
  }));

describe('checkRootAuthorizations', () => {
  it('detects unexercised reciprocal root dependency edges', () => {
    const rootFragmentA: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/a/main.ts', to: 'src/b/main.ts' }],
      path: 'src/a',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };
    const rootFragmentB: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/b/main.ts', to: 'src/a/main.ts' }],
      path: 'src/b',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };

    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [createTreeDeclaration([rootFragmentA, rootFragmentB])],
        },
      },
    };

    const outcomes = checkRootAuthorizations(model, []);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]?.constraint).toBe(
      'unverified/cyclic-root-authorization'
    );
    expect(outcomes[0]?.element).toBe('src/a');
  });

  it('suppresses outcome when root cycle is exercised in code', () => {
    const rootFragmentA: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/a/main.ts', to: 'src/b/main.ts' }],
      path: 'src/a',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };
    const rootFragmentB: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/b/main.ts', to: 'src/a/main.ts' }],
      path: 'src/b',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };

    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [createTreeDeclaration([rootFragmentA, rootFragmentB])],
        },
      },
    };

    const dependencyCycles: readonly TAcyclicityOutcome[] = [
      createOutcome.acyclicity('acyclicity/dependency-cycle', {
        cycle: [['src/a/main.ts', 'src/b/main.ts', 'src/a/main.ts']],
        element: 'src/a/main.ts',
      }),
    ];

    expect(checkRootAuthorizations(model, dependencyCycles)).toEqual([]);
  });

  it('returns empty array when ranked root nodes form an acyclic DAG across root fragments', () => {
    const rootFragmentA: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/a/a-high.ts', to: 'src/b/b.ts' }],
      path: 'src/a',
      rootNodes: [
        { name: 'a-low.ts', rank: 0 },
        { name: 'a-high.ts', rank: 1 },
      ],
      subRootFragments: [],
    };
    const rootFragmentB: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/b/b.ts', to: 'src/a/a-low.ts' }],
      path: 'src/b',
      rootNodes: [{ name: 'b.ts', rank: 0 }],
      subRootFragments: [],
    };

    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [createTreeDeclaration([rootFragmentA, rootFragmentB])],
        },
      },
    };

    expect(checkRootAuthorizations(model, [])).toEqual([]);
  });

  it('detects cycle induced through intra-fragment rank descent when unexercised and suppresses when exercised even alongside local 2-cycle', () => {
    const rootFragmentA: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/a/a-low.ts', to: 'src/b/b.ts' }],
      path: 'src/a',
      rootNodes: [
        { name: 'a-low.ts', rank: 0 },
        { name: 'a-high.ts', rank: 1 },
      ],
      subRootFragments: [],
    };
    const rootFragmentB: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/b/b.ts', to: 'src/c/c.ts' }],
      path: 'src/b',
      rootNodes: [{ name: 'b.ts', rank: 0 }],
      subRootFragments: [],
    };
    const rootFragmentC: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/c/c.ts', to: 'src/a/a-high.ts' }],
      path: 'src/c',
      rootNodes: [{ name: 'c.ts', rank: 0 }],
      subRootFragments: [],
    };

    const base = verificationModel();
    const treeDeclaration = createTreeDeclaration([
      rootFragmentA,
      rootFragmentB,
      rootFragmentC,
    ]);

    const onlyLocalCycleModel: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: { ...base.basis.declarations, trees: [treeDeclaration] },
      },
      graph: {
        ...base.graph,
        edgeMetadata: createGraphEdges([
          ['src/a/a-high.ts', 'src/a/a-low.ts'],
          ['src/a/a-low.ts', 'src/a/a-high.ts'],
        ]),
      },
    };
    expect(checkRootAuthorizations(onlyLocalCycleModel, [])).toEqual([
      expect.objectContaining({
        constraint: 'unverified/cyclic-root-authorization',
        element: 'src/a',
      }),
    ]);

    const exercisedCrossCycleModel: TVerificationModel = {
      ...onlyLocalCycleModel,
      graph: {
        ...base.graph,
        edgeMetadata: createGraphEdges([
          ['src/a/a-high.ts', 'src/a/a-low.ts'],
          ['src/a/a-low.ts', 'src/a/a-high.ts'],
          ['src/a/a-low.ts', 'src/b/b.ts'],
          ['src/b/b.ts', 'src/c/c.ts'],
          ['src/c/c.ts', 'src/a/a-high.ts'],
        ]),
      },
    };
    expect(checkRootAuthorizations(exercisedCrossCycleModel, [])).toEqual([]);
  });

  it('deduplicates outcomes when multiple distinct root node SCCs share the same minimum fragment path', () => {
    const rootFragmentA: TEffectiveRootFragment = {
      dependencyPairs: [
        { from: 'src/a/one.ts', to: 'src/b/b.ts' },
        { from: 'src/a/two.ts', to: 'src/c/c.ts' },
      ],
      path: 'src/a',
      rootNodes: [
        { name: 'one.ts', rank: 0 },
        { name: 'two.ts', rank: 0 },
      ],
      subRootFragments: [],
    };
    const rootFragmentB: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/b/b.ts', to: 'src/a/one.ts' }],
      path: 'src/b',
      rootNodes: [{ name: 'b.ts', rank: 0 }],
      subRootFragments: [],
    };
    const rootFragmentC: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/c/c.ts', to: 'src/a/two.ts' }],
      path: 'src/c',
      rootNodes: [{ name: 'c.ts', rank: 0 }],
      subRootFragments: [],
    };

    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [
            createTreeDeclaration([
              rootFragmentA,
              rootFragmentB,
              rootFragmentC,
            ]),
          ],
        },
      },
    };

    const outcomes = checkRootAuthorizations(model, []);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]?.element).toBe('src/a');
  });

  it('returns empty array when root fragment authorizations are acyclic', () => {
    const rootFragmentA: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/a/main.ts', to: 'src/b/main.ts' }],
      path: 'src/a',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };
    const rootFragmentB: TEffectiveRootFragment = {
      dependencyPairs: [],
      path: 'src/b',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };

    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [createTreeDeclaration([rootFragmentA, rootFragmentB])],
        },
      },
    };

    expect(checkRootAuthorizations(model, [])).toEqual([]);
  });

  it('returns empty array when there are fewer than 2 root fragments', () => {
    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [createTreeDeclaration([])],
        },
      },
    };

    expect(checkRootAuthorizations(model, [])).toEqual([]);
  });

  it('sorts multiple disjoint cyclic root authorization outcomes by fragment path', () => {
    const rootA: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/a/main.ts', to: 'src/b/main.ts' }],
      path: 'src/a',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };
    const rootB: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/b/main.ts', to: 'src/a/main.ts' }],
      path: 'src/b',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };
    const rootC: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/c/main.ts', to: 'src/d/main.ts' }],
      path: 'src/c',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };
    const rootD: TEffectiveRootFragment = {
      dependencyPairs: [{ from: 'src/d/main.ts', to: 'src/c/main.ts' }],
      path: 'src/d',
      rootNodes: [{ name: 'main.ts', rank: 0 }],
      subRootFragments: [],
    };

    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [createTreeDeclaration([rootC, rootD, rootA, rootB])],
        },
      },
    };

    const outcomes = checkRootAuthorizations(model, []);
    expect(outcomes.map((outcome) => outcome.element)).toEqual([
      'src/a',
      'src/c',
    ]);
  });
});
