import { describe, expect, it } from 'vitest';

import type {
  TDependencyGraph,
  TEdgeMetadata,
  TInventory,
  TInventoryItem,
  TItemClassification,
  TLogicalDomainKind,
  TNodeKind,
  TTaxonomyModel,
  TVerificationModel,
} from '../../_conformity@shared/_types/verification-model.type.js';

import { verificationModel } from '../_norms@shared/_mocks/verification-model.mock.js';
import { verifyFractalBranchUnidirectionality } from './fractal-branch-unidirectionality.norm.js';
import {
  buildBranchUnidirectionalityOutcome,
  collectBranchCandidateSources,
  compareBranchOutcomes,
  isFractalBranchUnidirectionalityViolation,
} from './fractal-branch-unidirectionality.util.js';

type TModelEntry = {
  readonly depth: number;
  readonly domainKind?: TLogicalDomainKind;
  readonly id: number;
  readonly kind: 'directory' | 'file';
  readonly nodeKind?: TNodeKind;
  readonly parentId: null | number;
  readonly path: string;
  readonly preorderEnd: number;
  readonly preorderStart: number;
  readonly treeOrigin?: null | string;
};

const buildTestModel = (
  entries: readonly TModelEntry[],
  edges: readonly TEdgeMetadata[],
  extraPaths: readonly string[] = []
): TVerificationModel => {
  const items: TInventoryItem[] = [];
  const pathToId = new Map<string, number>();
  const realPathToId = new Map<string, number>();
  const byItemId = new Map<number, TItemClassification>();
  const byPath = new Map<string, TItemClassification>();
  const classifications: TItemClassification[] = [];

  for (const entry of entries) {
    const item: TInventoryItem = {
      depth: entry.depth,
      id: entry.id,
      isSymlink: false,
      kind: entry.kind,
      parentId: entry.parentId,
      path: entry.path,
      preorderEnd: entry.preorderEnd,
      preorderStart: entry.preorderStart,
      realPath: entry.path,
      treeOrigin: entry.treeOrigin === undefined ? 'src' : entry.treeOrigin,
    };
    items[entry.id] = item;
    pathToId.set(entry.path, entry.id);
    realPathToId.set(entry.path, entry.id);

    const classification: TItemClassification = {
      domainKind: entry.domainKind ?? null,
      entryKind: entry.kind,
      fragmentInternalRank: null,
      imposedRoleName: null,
      itemId: entry.id,
      nodeKind: entry.nodeKind ?? null,
      path: entry.path,
      relationalQualifications: {
        isParentCategory: false,
        isPathFragment: false,
        isPrivateCategory: false,
        isSubFragment: false,
        isSubLayer: false,
        parentFragmentPath: null,
      },
      role: { kind: 'absent', roleName: null },
    };
    byItemId.set(entry.id, classification);
    byPath.set(entry.path, classification);
    classifications.push(classification);
  }

  const inventory: TInventory = { items, pathToId, realPathToId };
  const taxonomy: TTaxonomyModel = { byItemId, byPath, classifications };

  const fileEntries = entries
    .filter((entry) => entry.kind === 'file')
    .map((entry) => entry.path);
  const allVertices = [...new Set([...fileEntries, ...extraPaths])];
  const pathToVertex = new Map<string, number>();
  for (const [index, vertexPath] of allVertices.entries()) {
    pathToVertex.set(vertexPath, index);
  }

  const rowOffsets = new Int32Array(allVertices.length + 1);
  const columnTargets: number[] = [];
  const orderedEdgeMetadata: TEdgeMetadata[] = [];

  let edgeOffset = 0;
  for (const [vIndex, vPath] of allVertices.entries()) {
    rowOffsets[vIndex] = edgeOffset;
    const outgoing = edges.filter(
      (edgeEntry) => edgeEntry.sourcePath === vPath
    );
    for (const edge of outgoing) {
      const destinationIndex = pathToVertex.get(edge.destinationPath);
      if (destinationIndex === undefined) {
        continue;
      }
      columnTargets.push(destinationIndex);
      orderedEdgeMetadata.push(edge);
      edgeOffset += 1;
    }
  }
  rowOffsets[allVertices.length] = edgeOffset;

  const base = verificationModel();
  const graph: TDependencyGraph = {
    ...base.graph,
    columnTargets: Int32Array.from(columnTargets),
    edgeCount: orderedEdgeMetadata.length,
    edgeMetadata: orderedEdgeMetadata,
    pathToVertex,
    rowOffsets,
    vertexCount: allVertices.length,
    vertexToPath: allVertices,
  };

  return {
    ...base,
    basis: {
      ...base.basis,
      inventory,
    },
    graph,
    taxonomy,
  };
};

const createEdge = (
  from: string,
  to: string,
  specifier: string
): TEdgeMetadata => ({
  aliasAlternatives: [],
  aliasUsed: null,
  destinationPath: to,
  importIndex: 0,
  isTypeOnly: false,
  position: { column: 1, line: 1 },
  sourcePath: from,
  specifier,
  syntaxKind: 'named-import',
});

const branchTreeEntries: readonly TModelEntry[] = [
  {
    depth: 0,
    domainKind: 'root-fragment',
    id: 0,
    kind: 'directory',
    parentId: null,
    path: 'src',
    preorderEnd: 15,
    preorderStart: 0,
  },
  {
    depth: 1,
    id: 1,
    kind: 'file',
    nodeKind: 'root-node',
    parentId: 0,
    path: 'src/main.ts',
    preorderEnd: 1,
    preorderStart: 1,
  },
  {
    depth: 1,
    domainKind: 'root-fragment',
    id: 2,
    kind: 'directory',
    parentId: 0,
    path: 'src/child',
    preorderEnd: 3,
    preorderStart: 2,
  },
  {
    depth: 2,
    id: 3,
    kind: 'file',
    nodeKind: 'root-node',
    parentId: 2,
    path: 'src/child/entry.ts',
    preorderEnd: 3,
    preorderStart: 3,
  },
  {
    depth: 1,
    domainKind: 'category',
    id: 4,
    kind: 'directory',
    parentId: 0,
    path: 'src/_types',
    preorderEnd: 5,
    preorderStart: 4,
  },
  {
    depth: 2,
    id: 5,
    kind: 'file',
    nodeKind: 'category-node',
    parentId: 4,
    path: 'src/_types/other.type.ts',
    preorderEnd: 5,
    preorderStart: 5,
  },
  {
    depth: 1,
    domainKind: 'fractal-branch',
    id: 6,
    kind: 'directory',
    parentId: 0,
    path: 'src/_src@shared',
    preorderEnd: 8,
    preorderStart: 6,
  },
  {
    depth: 2,
    domainKind: 'category',
    id: 7,
    kind: 'directory',
    parentId: 6,
    path: 'src/_src@shared/_types',
    preorderEnd: 8,
    preorderStart: 7,
  },
  {
    depth: 3,
    id: 8,
    kind: 'file',
    nodeKind: 'category-node',
    parentId: 7,
    path: 'src/_src@shared/_types/start.type.ts',
    preorderEnd: 8,
    preorderStart: 8,
  },
  {
    depth: 1,
    domainKind: 'category',
    id: 9,
    kind: 'directory',
    parentId: 0,
    path: 'src/_utils',
    preorderEnd: 15,
    preorderStart: 9,
  },
  {
    depth: 2,
    domainKind: 'fragment',
    id: 10,
    kind: 'directory',
    parentId: 9,
    path: 'src/_utils/unit',
    preorderEnd: 15,
    preorderStart: 10,
  },
  {
    depth: 3,
    id: 11,
    kind: 'file',
    nodeKind: 'access-node',
    parentId: 10,
    path: 'src/_utils/unit/index.ts',
    preorderEnd: 11,
    preorderStart: 11,
  },
  {
    depth: 3,
    id: 12,
    kind: 'file',
    nodeKind: 'master-node',
    parentId: 10,
    path: 'src/_utils/unit/unit.util.ts',
    preorderEnd: 12,
    preorderStart: 12,
  },
  {
    depth: 3,
    domainKind: 'fractal-branch',
    id: 13,
    kind: 'directory',
    parentId: 10,
    path: 'src/_utils/unit/_unit@shared',
    preorderEnd: 15,
    preorderStart: 13,
  },
  {
    depth: 4,
    domainKind: 'category',
    id: 14,
    kind: 'directory',
    parentId: 13,
    path: 'src/_utils/unit/_unit@shared/_types',
    preorderEnd: 15,
    preorderStart: 14,
  },
  {
    depth: 5,
    id: 15,
    kind: 'file',
    nodeKind: 'category-node',
    parentId: 14,
    path: 'src/_utils/unit/_unit@shared/_types/deep.type.ts',
    preorderEnd: 15,
    preorderStart: 15,
  },
];

describe('verifyFractalBranchUnidirectionality', () => {
  it.each([
    ['direct parent node', 'src/main.ts', '../../main.js'],
    [
      'private Access Node',
      'src/_utils/unit/index.ts',
      '../../_utils/unit/index.js',
    ],
    [
      'sibling Category Node',
      'src/_types/other.type.ts',
      '../../_types/other.type.js',
    ],
    ['child Root Node', 'src/child/entry.ts', '../../child/entry.js'],
    [
      'nested sibling Branch node',
      'src/_utils/unit/_unit@shared/_types/deep.type.ts',
      '../../_utils/unit/_unit@shared/_types/deep.type.js',
    ],
  ])('rejects a direct Branch return to a %s', (_label, target, specifier) => {
    const source = 'src/_src@shared/_types/start.type.ts';
    const edges = [createEdge(source, target, specifier)];
    const model = buildTestModel(branchTreeEntries, edges);
    const outcomes = verifyFractalBranchUnidirectionality(model);

    expect(outcomes).toEqual([
      expect.objectContaining({
        constraint: 'dependency/fractal-branch-unidirectionality',
        from: source,
        specifier,
        to: target,
      }),
    ]);
  });

  it('detects violations along a chain A -> X -> Y -> Z with three sources', () => {
    const chainEntries: TModelEntry[] = [
      ...branchTreeEntries,
      {
        depth: 3,
        id: 16,
        kind: 'file',
        nodeKind: 'category-node',
        parentId: 7,
        path: 'src/_src@shared/_types/middle.type.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
      {
        depth: 3,
        id: 17,
        kind: 'file',
        nodeKind: 'category-node',
        parentId: 7,
        path: 'src/_src@shared/_types/last.type.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
    ];

    const edges = [
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'src/_src@shared/_types/middle.type.ts',
        './middle.type.js'
      ),
      createEdge(
        'src/_src@shared/_types/middle.type.ts',
        'src/_src@shared/_types/last.type.ts',
        './last.type.js'
      ),
      createEdge(
        'src/_src@shared/_types/last.type.ts',
        'src/_types/other.type.ts',
        '../../_types/other.type.js'
      ),
    ];

    const model = buildTestModel(chainEntries, edges);
    const outcomes = verifyFractalBranchUnidirectionality(model);

    expect(outcomes).toEqual([
      expect.objectContaining({
        from: 'src/_src@shared/_types/last.type.ts',
        to: 'src/_types/other.type.ts',
      }),
      expect.objectContaining({
        chain: [
          'src/_src@shared/_types/middle.type.ts',
          'src/_src@shared/_types/last.type.ts',
          'src/_types/other.type.ts',
        ],
        from: 'src/_src@shared/_types/middle.type.ts',
        to: 'src/_types/other.type.ts',
      }),
      expect.objectContaining({
        chain: [
          'src/_src@shared/_types/start.type.ts',
          'src/_src@shared/_types/middle.type.ts',
          'src/_src@shared/_types/last.type.ts',
          'src/_types/other.type.ts',
        ],
        from: 'src/_src@shared/_types/start.type.ts',
        to: 'src/_types/other.type.ts',
      }),
    ]);
  });

  it('allows a local Branch to consume an accessible ancestor Branch', () => {
    const edges = [
      createEdge(
        'src/_utils/unit/_unit@shared/_types/deep.type.ts',
        'src/_src@shared/_types/start.type.ts',
        '../../../../_src@shared/_types/start.type.js'
      ),
    ];
    const model = buildTestModel(branchTreeEntries, edges);
    expect(verifyFractalBranchUnidirectionality(model)).toEqual([]);
  });

  it('detects returns through external code outside all Fractal Trees', () => {
    const edges = [
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'external.ts',
        '../../external.js'
      ),
      createEdge('external.ts', 'src/main.ts', './src/main.js'),
    ];
    const model = buildTestModel(branchTreeEntries, edges, ['external.ts']);
    const outcomes = verifyFractalBranchUnidirectionality(model);

    expect(outcomes).toEqual([
      expect.objectContaining({
        chain: [
          'src/_src@shared/_types/start.type.ts',
          'external.ts',
          'src/main.ts',
        ],
        from: 'src/_src@shared/_types/start.type.ts',
        to: 'src/main.ts',
      }),
    ]);
  });

  it('detects returns through another Fractal Tree', () => {
    const interTreeEntries: TModelEntry[] = [
      ...branchTreeEntries,
      {
        depth: 0,
        domainKind: 'root-fragment',
        id: 18,
        kind: 'directory',
        parentId: null,
        path: 'lib',
        preorderEnd: 20,
        preorderStart: 18,
        treeOrigin: 'lib',
      },
      {
        depth: 1,
        id: 19,
        kind: 'file',
        nodeKind: 'root-node',
        parentId: 18,
        path: 'lib/entry.ts',
        preorderEnd: 19,
        preorderStart: 19,
        treeOrigin: 'lib',
      },
    ];

    const edges = [
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'lib/entry.ts',
        '../../lib/entry.js'
      ),
      createEdge('lib/entry.ts', 'src/main.ts', '../src/main.js'),
    ];

    const model = buildTestModel(interTreeEntries, edges);
    const outcomes = verifyFractalBranchUnidirectionality(model);

    expect(outcomes).toEqual([
      expect.objectContaining({
        chain: [
          'src/_src@shared/_types/start.type.ts',
          'lib/entry.ts',
          'src/main.ts',
        ],
        from: 'src/_src@shared/_types/start.type.ts',
        to: 'src/main.ts',
      }),
    ]);
  });

  it('governs nested Branches correctly within Compound Component architecture', () => {
    const nestedEntries: TModelEntry[] = [
      {
        depth: 0,
        domainKind: 'root-fragment',
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 20,
        preorderStart: 0,
      },
      {
        depth: 1,
        domainKind: 'category',
        id: 1,
        kind: 'directory',
        parentId: 0,
        path: 'src/_components',
        preorderEnd: 20,
        preorderStart: 1,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 2,
        kind: 'directory',
        parentId: 1,
        path: 'src/_components/table',
        preorderEnd: 20,
        preorderStart: 2,
      },
      {
        depth: 3,
        id: 3,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 2,
        path: 'src/_components/table/table.component.ts',
        preorderEnd: 3,
        preorderStart: 3,
      },
      {
        depth: 3,
        domainKind: 'fractal-branch',
        id: 4,
        kind: 'directory',
        parentId: 2,
        path: 'src/_components/table/_table@shared',
        preorderEnd: 7,
        preorderStart: 4,
      },
      {
        depth: 4,
        domainKind: 'category',
        id: 5,
        kind: 'directory',
        parentId: 4,
        path: 'src/_components/table/_table@shared/_types',
        preorderEnd: 7,
        preorderStart: 5,
      },
      {
        depth: 5,
        id: 6,
        kind: 'file',
        nodeKind: 'category-node',
        parentId: 5,
        path: 'src/_components/table/_table@shared/_types/table-sort.type.ts',
        preorderEnd: 6,
        preorderStart: 6,
      },
      {
        depth: 3,
        domainKind: 'category',
        id: 7,
        kind: 'directory',
        parentId: 2,
        path: 'src/_components/table/_components',
        preorderEnd: 15,
        preorderStart: 7,
      },
      {
        depth: 4,
        domainKind: 'fractal-branch',
        id: 8,
        kind: 'directory',
        parentId: 7,
        path: 'src/_components/table/_components/_components@shared',
        preorderEnd: 11,
        preorderStart: 8,
      },
      {
        depth: 5,
        domainKind: 'category',
        id: 9,
        kind: 'directory',
        parentId: 8,
        path: 'src/_components/table/_components/_components@shared/_hooks',
        preorderEnd: 11,
        preorderStart: 9,
      },
      {
        depth: 6,
        domainKind: 'fragment',
        id: 10,
        kind: 'directory',
        parentId: 9,
        path: 'src/_components/table/_components/_components@shared/_hooks/use-table-context',
        preorderEnd: 11,
        preorderStart: 10,
      },
      {
        depth: 7,
        id: 11,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 10,
        path: 'src/_components/table/_components/_components@shared/_hooks/use-table-context/use-table-context.hook.ts',
        preorderEnd: 11,
        preorderStart: 11,
      },
      {
        depth: 4,
        domainKind: 'fragment',
        id: 12,
        kind: 'directory',
        parentId: 7,
        path: 'src/_components/table/_components/table-row',
        preorderEnd: 15,
        preorderStart: 12,
      },
      {
        depth: 5,
        id: 13,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 12,
        path: 'src/_components/table/_components/table-row/table-row.component.ts',
        preorderEnd: 13,
        preorderStart: 13,
      },
    ];

    const source =
      'src/_components/table/_components/_components@shared/_hooks/use-table-context/use-table-context.hook.ts';

    const ancestorAllowedEdges = [
      createEdge(
        source,
        'src/_components/table/_table@shared/_types/table-sort.type.ts',
        '../../../_table@shared/_types/table-sort.type.js'
      ),
    ];
    const allowedModel = buildTestModel(nestedEntries, ancestorAllowedEdges);
    expect(verifyFractalBranchUnidirectionality(allowedModel)).toEqual([]);

    const tableBranchSource =
      'src/_components/table/_table@shared/_types/table-sort.type.ts';
    const directParentViolationEdges = [
      createEdge(
        tableBranchSource,
        'src/_components/table/table.component.ts',
        '../../table.component.js'
      ),
    ];
    const parentViolationModel = buildTestModel(
      nestedEntries,
      directParentViolationEdges
    );
    const parentOutcomes =
      verifyFractalBranchUnidirectionality(parentViolationModel);
    expect(parentOutcomes).toEqual([
      expect.objectContaining({
        from: tableBranchSource,
        to: 'src/_components/table/table.component.ts',
      }),
    ]);

    const outerParentNonBranchEdges = [
      createEdge(
        source,
        'src/_components/table/table.component.ts',
        '../../../../table.component.js'
      ),
    ];
    const outerParentModel = buildTestModel(
      nestedEntries,
      outerParentNonBranchEdges
    );
    expect(verifyFractalBranchUnidirectionality(outerParentModel)).toEqual([]);

    const siblingSubtreeViolationEdges = [
      createEdge(
        source,
        'src/_components/table/_components/table-row/table-row.component.ts',
        '../../../table-row/table-row.component.js'
      ),
    ];
    const siblingViolationModel = buildTestModel(
      nestedEntries,
      siblingSubtreeViolationEdges
    );
    const siblingOutcomes = verifyFractalBranchUnidirectionality(
      siblingViolationModel
    );
    expect(siblingOutcomes).toEqual([
      expect.objectContaining({
        from: source,
        to: 'src/_components/table/_components/table-row/table-row.component.ts',
      }),
    ]);
  });

  it('guarantees deterministic output under input permutation', () => {
    const chainEntries: TModelEntry[] = [
      ...branchTreeEntries,
      {
        depth: 3,
        id: 16,
        kind: 'file',
        nodeKind: 'category-node',
        parentId: 7,
        path: 'src/_src@shared/_types/middle.type.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
      {
        depth: 3,
        id: 17,
        kind: 'file',
        nodeKind: 'category-node',
        parentId: 7,
        path: 'src/_src@shared/_types/last.type.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
    ];

    const edgeA = createEdge(
      'src/_src@shared/_types/start.type.ts',
      'src/_src@shared/_types/middle.type.ts',
      './middle.type.js'
    );
    const edgeB = createEdge(
      'src/_src@shared/_types/middle.type.ts',
      'src/_src@shared/_types/last.type.ts',
      './last.type.js'
    );
    const edgeC = createEdge(
      'src/_src@shared/_types/last.type.ts',
      'src/_types/other.type.ts',
      '../../_types/other.type.js'
    );

    const model1 = buildTestModel(chainEntries, [edgeA, edgeB, edgeC]);
    const model2 = buildTestModel(chainEntries, [edgeC, edgeA, edgeB]);

    const outcomes1 = verifyFractalBranchUnidirectionality(model1);
    const outcomes2 = verifyFractalBranchUnidirectionality(model2);

    expect(outcomes1).toEqual(outcomes2);
  });

  it('sorts multiple outcomes deterministically using compareBranchOutcomes', () => {
    const edges = [
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'src/main.ts',
        '../../main.js'
      ),
      createEdge(
        'src/_utils/unit/_unit@shared/_types/deep.type.ts',
        'src/_utils/unit/unit.util.ts',
        '../../unit.util.js'
      ),
    ];
    const model = buildTestModel(branchTreeEntries, edges);
    const outcomes = verifyFractalBranchUnidirectionality(model);

    expect(outcomes.map((item) => ('from' in item ? item.from : ''))).toEqual([
      'src/_src@shared/_types/start.type.ts',
      'src/_utils/unit/_unit@shared/_types/deep.type.ts',
    ]);
  });

  it('does not mutate the verification model', () => {
    const edges = [
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'src/main.ts',
        '../../main.js'
      ),
    ];
    const model = buildTestModel(branchTreeEntries, edges);
    const snapshot = JSON.stringify(model);

    verifyFractalBranchUnidirectionality(model);

    expect(JSON.stringify(model)).toBe(snapshot);
  });

  it('orders dependency outcomes deterministically across all compareBranchOutcomes tie-breakers', () => {
    const baseOutcome = {
      constraint: 'dependency/fractal-branch-unidirectionality' as const,
      element: 'src/_src@shared/a.ts',
      family: 'dependency' as const,
      from: 'src/_src@shared/a.ts',
      importIndex: 0,
      message: 'msg',
      normativeReference: 'FAF §6.6.2',
      position: { column: 1, line: 1 },
      specifier: './target.js',
      to: 'src/a.ts',
    };

    expect(
      compareBranchOutcomes(baseOutcome, {
        ...baseOutcome,
        from: 'src/_src@shared/b.ts',
      })
    ).toBeLessThan(0);
    expect(
      compareBranchOutcomes(baseOutcome, {
        ...baseOutcome,
        position: { column: 1, line: 2 },
      })
    ).toBeLessThan(0);
    const withoutPosition = {
      constraint: 'dependency/fractal-branch-unidirectionality' as const,
      element: 'src/_src@shared/a.ts',
      family: 'dependency' as const,
      from: 'src/_src@shared/a.ts',
      importIndex: 0,
      message: 'msg',
      normativeReference: 'FAF §6.6.2',
      specifier: './target.js',
      to: 'src/a.ts',
    };
    expect(compareBranchOutcomes(withoutPosition, baseOutcome)).toBeLessThan(0);
    expect(compareBranchOutcomes(baseOutcome, withoutPosition)).toBeGreaterThan(
      0
    );
    const withoutSpecifier = {
      chain: ['a', 'b'],
      constraint: 'dependency/fractal-branch-unidirectionality' as const,
      element: 'src/_src@shared/a.ts',
      family: 'dependency' as const,
      from: 'src/_src@shared/a.ts',
      importIndex: 0,
      message: 'msg',
      normativeReference: 'FAF §6.6.2',
      position: { column: 1, line: 1 },
      to: 'src/a.ts',
    };
    expect(
      compareBranchOutcomes(withoutSpecifier, {
        ...withoutSpecifier,
        specifier: './a.js',
      })
    ).toBeLessThan(0);
    expect(
      compareBranchOutcomes(
        { ...withoutSpecifier, specifier: './a.js' },
        withoutSpecifier
      )
    ).toBeGreaterThan(0);
    expect(
      compareBranchOutcomes(baseOutcome, { ...baseOutcome, importIndex: 1 })
    ).toBeLessThan(0);
    expect(
      compareBranchOutcomes(baseOutcome, { ...baseOutcome, to: 'src/b.ts' })
    ).toBeLessThan(0);
    expect(
      compareBranchOutcomes(baseOutcome, {
        ...baseOutcome,
        chain: ['a', 'b'],
      })
    ).toBeLessThan(0);
    expect(
      compareBranchOutcomes({ ...baseOutcome, chain: ['a', 'b'] }, baseOutcome)
    ).toBeGreaterThan(0);
    expect(
      compareBranchOutcomes(
        { ...baseOutcome, chain: ['a', 'b'] },
        { ...baseOutcome, chain: ['a', 'b', 'c'] }
      )
    ).toBeLessThan(0);
    expect(
      compareBranchOutcomes(
        { ...baseOutcome, chain: ['a', 'b'] },
        { ...baseOutcome, chain: ['a', 'c'] }
      )
    ).toBeLessThan(0);
    expect(
      compareBranchOutcomes(
        { ...baseOutcome, chain: ['a', 'b'], specifier: './a.js' },
        { ...baseOutcome, chain: ['a', 'b'], specifier: './b.js' }
      )
    ).toBeLessThan(0);
    expect(compareBranchOutcomes(baseOutcome, { ...baseOutcome })).toBe(0);
  });

  it('checks access nodes inside a Fractal Branch while ignoring foreign nodes, unclassified nodes, invalid parents, and non-file destinations', () => {
    const entries: TModelEntry[] = [
      ...branchTreeEntries,
      {
        depth: 1,
        id: 16,
        kind: 'file',
        nodeKind: 'foreign-node',
        parentId: 0,
        path: 'src/foreign.ts',
        preorderEnd: 16,
        preorderStart: 16,
      },
      {
        depth: 3,
        id: 17,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 7,
        path: 'src/_src@shared/_types/index.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
      {
        depth: 3,
        id: 18,
        kind: 'file',
        parentId: 7,
        path: 'src/_src@shared/_types/unclassified.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
      {
        depth: 3,
        id: 19,
        kind: 'file',
        nodeKind: 'category-node',
        parentId: 999,
        path: 'src/_src@shared/_types/orphan.type.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
    ];
    const edges = [
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'src/foreign.ts',
        '../../foreign.js'
      ),
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'src/_src@shared/_types/unclassified.ts',
        './unclassified.js'
      ),
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'src',
        '../../index.js'
      ),
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'src/dangling.ts',
        '../../dangling.js'
      ),
      createEdge(
        'src/_src@shared/_types/index.ts',
        'src/main.ts',
        '../../main.js'
      ),
      createEdge(
        'src/_src@shared/_types/orphan.type.ts',
        'src/main.ts',
        '../../main.js'
      ),
    ];
    const model = buildTestModel(entries, edges, ['src', 'src/dangling.ts']);
    const danglingModel: TVerificationModel = {
      ...model,
      basis: {
        ...model.basis,
        inventory: {
          ...model.basis.inventory,
          pathToId: new Map([
            ...model.basis.inventory.pathToId,
            ['src/dangling.ts', 999],
          ]),
        },
      },
      graph: {
        ...model.graph,
        vertexCount: model.graph.vertexCount + 1,
      },
    };
    expect(verifyFractalBranchUnidirectionality(danglingModel)).toEqual([
      expect.objectContaining({
        constraint: 'dependency/fractal-branch-unidirectionality',
        from: 'src/_src@shared/_types/index.ts',
        to: 'src/main.ts',
      }),
    ]);
    expect(
      collectBranchCandidateSources(
        danglingModel.graph,
        danglingModel.basis.inventory,
        danglingModel.taxonomy
      ).some((source) => source.path === 'src/_src@shared/_types/start.type.ts')
    ).toBe(true);
    expect(
      isFractalBranchUnidirectionalityViolation(
        'src/_src@shared/_types/start.type.ts',
        'src/foreign.ts',
        danglingModel.basis.inventory,
        danglingModel.taxonomy
      )
    ).toBe(false);
    expect(
      buildBranchUnidirectionalityOutcome({
        chain: ['src/_src@shared/_types/start.type.ts'],
        firstEdge: createEdge(
          'src/_src@shared/_types/start.type.ts',
          'src/main.ts',
          '../../main.js'
        ),
        sourcePath: 'src/_src@shared/_types/start.type.ts',
        targetVertex: 1,
      }).to
    ).toBe('src/_src@shared/_types/start.type.ts');
  });

  it('detects indirect unidirectionality violation from a nested Branch through a deeper outer Branch node', () => {
    const entries: readonly TModelEntry[] = [
      {
        depth: 0,
        domainKind: 'root-fragment',
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 20,
        preorderStart: 0,
      },
      {
        depth: 1,
        domainKind: 'fractal-branch',
        id: 1,
        kind: 'directory',
        parentId: 0,
        path: 'src/_src@shared',
        preorderEnd: 20,
        preorderStart: 1,
      },
      {
        depth: 2,
        domainKind: 'layer',
        id: 2,
        kind: 'directory',
        parentId: 1,
        path: 'src/_src@shared/_ui',
        preorderEnd: 11,
        preorderStart: 2,
      },
      {
        depth: 3,
        domainKind: 'category',
        id: 3,
        kind: 'directory',
        parentId: 2,
        path: 'src/_src@shared/_ui/_components',
        preorderEnd: 11,
        preorderStart: 3,
      },
      {
        depth: 4,
        domainKind: 'fragment',
        id: 4,
        kind: 'directory',
        parentId: 3,
        path: 'src/_src@shared/_ui/_components/card',
        preorderEnd: 11,
        preorderStart: 4,
      },
      {
        depth: 5,
        id: 5,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 4,
        path: 'src/_src@shared/_ui/_components/card/index.ts',
        preorderEnd: 5,
        preorderStart: 5,
      },
      {
        depth: 5,
        id: 6,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 4,
        path: 'src/_src@shared/_ui/_components/card/card.component.tsx',
        preorderEnd: 6,
        preorderStart: 6,
      },
      {
        depth: 5,
        domainKind: 'fractal-branch',
        id: 7,
        kind: 'directory',
        parentId: 4,
        path: 'src/_src@shared/_ui/_components/card/_card@shared',
        preorderEnd: 11,
        preorderStart: 7,
      },
      {
        depth: 6,
        domainKind: 'category',
        id: 8,
        kind: 'directory',
        parentId: 7,
        path: 'src/_src@shared/_ui/_components/card/_card@shared/_utils',
        preorderEnd: 11,
        preorderStart: 8,
      },
      {
        depth: 7,
        domainKind: 'fragment',
        id: 9,
        kind: 'directory',
        parentId: 8,
        path: 'src/_src@shared/_ui/_components/card/_card@shared/_utils/helper',
        preorderEnd: 11,
        preorderStart: 9,
      },
      {
        depth: 8,
        id: 10,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 9,
        path: 'src/_src@shared/_ui/_components/card/_card@shared/_utils/helper/index.ts',
        preorderEnd: 10,
        preorderStart: 10,
      },
      {
        depth: 8,
        id: 11,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 9,
        path: 'src/_src@shared/_ui/_components/card/_card@shared/_utils/helper/helper.util.ts',
        preorderEnd: 11,
        preorderStart: 11,
      },
      {
        depth: 2,
        domainKind: 'layer',
        id: 12,
        kind: 'directory',
        parentId: 1,
        path: 'src/_src@shared/_network',
        preorderEnd: 20,
        preorderStart: 12,
      },
      {
        depth: 3,
        domainKind: 'category',
        id: 13,
        kind: 'directory',
        parentId: 12,
        path: 'src/_src@shared/_network/_apis',
        preorderEnd: 20,
        preorderStart: 13,
      },
      {
        depth: 4,
        domainKind: 'sub-category',
        id: 14,
        kind: 'directory',
        parentId: 13,
        path: 'src/_src@shared/_network/_apis/_v1',
        preorderEnd: 20,
        preorderStart: 14,
      },
      {
        depth: 5,
        domainKind: 'sub-category',
        id: 15,
        kind: 'directory',
        parentId: 14,
        path: 'src/_src@shared/_network/_apis/_v1/_users',
        preorderEnd: 20,
        preorderStart: 15,
      },
      {
        depth: 6,
        domainKind: 'sub-category',
        id: 16,
        kind: 'directory',
        parentId: 15,
        path: 'src/_src@shared/_network/_apis/_v1/_users/_details',
        preorderEnd: 20,
        preorderStart: 16,
      },
      {
        depth: 7,
        domainKind: 'path-sub-category',
        id: 17,
        kind: 'directory',
        parentId: 16,
        path: 'src/_src@shared/_network/_apis/_v1/_users/_details/_[user-id]',
        preorderEnd: 20,
        preorderStart: 17,
      },
      {
        depth: 8,
        domainKind: 'fragment',
        id: 18,
        kind: 'directory',
        parentId: 17,
        path: 'src/_src@shared/_network/_apis/_v1/_users/_details/_[user-id]/get-user-details',
        preorderEnd: 20,
        preorderStart: 18,
      },
      {
        depth: 9,
        id: 19,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 18,
        path: 'src/_src@shared/_network/_apis/_v1/_users/_details/_[user-id]/get-user-details/index.ts',
        preorderEnd: 19,
        preorderStart: 19,
      },
      {
        depth: 9,
        id: 20,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 18,
        path: 'src/_src@shared/_network/_apis/_v1/_users/_details/_[user-id]/get-user-details/get-user-details.api.ts',
        preorderEnd: 20,
        preorderStart: 20,
      },
    ];

    const nestedBranchSource =
      'src/_src@shared/_ui/_components/card/_card@shared/_utils/helper/helper.util.ts';
    const outerBranchAccess =
      'src/_src@shared/_network/_apis/_v1/_users/_details/_[user-id]/get-user-details/index.ts';
    const outerBranchApi =
      'src/_src@shared/_network/_apis/_v1/_users/_details/_[user-id]/get-user-details/get-user-details.api.ts';
    const parentFragmentAccess =
      'src/_src@shared/_ui/_components/card/index.ts';

    const edges = [
      createEdge(
        nestedBranchSource,
        outerBranchAccess,
        '../../../../_network/_apis/_v1/_users/_details/_[user-id]/get-user-details/index.js'
      ),
      createEdge(
        outerBranchAccess,
        outerBranchApi,
        './get-user-details.api.js'
      ),
      createEdge(
        outerBranchApi,
        parentFragmentAccess,
        '../../../../../../../../_ui/_components/card/index.js'
      ),
    ];

    const model = buildTestModel(entries, edges);
    const outcomes = verifyFractalBranchUnidirectionality(model);

    expect(outcomes).toEqual([
      expect.objectContaining({
        chain: [
          nestedBranchSource,
          outerBranchAccess,
          outerBranchApi,
          parentFragmentAccess,
        ],
        constraint: 'dependency/fractal-branch-unidirectionality',
        from: nestedBranchSource,
        to: parentFragmentAccess,
      }),
    ]);
  });

  it('ignores intermediate foreign-node vertices, detects nested-to-outer branch returns, and reports parallel direct imports', () => {
    const entries: readonly TModelEntry[] = [
      ...branchTreeEntries,
      {
        depth: 3,
        id: 16,
        kind: 'file',
        nodeKind: 'foreign-node',
        parentId: 7,
        path: 'src/_src@shared/_types/foreign.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
      {
        depth: 4,
        domainKind: 'fractal-branch',
        id: 17,
        kind: 'directory',
        parentId: 7,
        path: 'src/_src@shared/_types/_types@shared',
        preorderEnd: 8,
        preorderStart: 8,
      },
      {
        depth: 5,
        domainKind: 'category',
        id: 18,
        kind: 'directory',
        parentId: 17,
        path: 'src/_src@shared/_types/_types@shared/_types',
        preorderEnd: 8,
        preorderStart: 8,
      },
      {
        depth: 6,
        id: 19,
        kind: 'file',
        nodeKind: 'category-node',
        parentId: 18,
        path: 'src/_src@shared/_types/_types@shared/_types/nested.type.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
    ];

    const foreignEdgeModel = buildTestModel(entries, [
      createEdge(
        'src/_src@shared/_types/start.type.ts',
        'src/_src@shared/_types/foreign.ts',
        './foreign.js'
      ),
      createEdge(
        'src/_src@shared/_types/foreign.ts',
        'src/main.ts',
        '../../main.js'
      ),
    ]);
    expect(verifyFractalBranchUnidirectionality(foreignEdgeModel)).toEqual([]);

    const parallelAndOuterModel = buildTestModel(entries, [
      {
        ...createEdge(
          'src/_src@shared/_types/start.type.ts',
          'src/main.ts',
          '../../main.js'
        ),
        importIndex: 0,
        position: { column: 1, line: 1 },
      },
      {
        ...createEdge(
          'src/_src@shared/_types/start.type.ts',
          'src/main.ts',
          '../../main.js'
        ),
        importIndex: 1,
        isTypeOnly: true,
        position: { column: 1, line: 2 },
        syntaxKind: 'type-only-import',
      },
      createEdge(
        'src/_src@shared/_types/_types@shared/_types/nested.type.ts',
        'src/_src@shared/_types/start.type.ts',
        '../../start.type.js'
      ),
    ]);

    const outcomes = verifyFractalBranchUnidirectionality(
      parallelAndOuterModel
    );
    expect(outcomes).toHaveLength(4);
    expect(outcomes).toMatchObject([
      {
        from: 'src/_src@shared/_types/_types@shared/_types/nested.type.ts',
        importIndex: 0,
        to: 'src/_src@shared/_types/start.type.ts',
      },
      {
        chain: [
          'src/_src@shared/_types/_types@shared/_types/nested.type.ts',
          'src/_src@shared/_types/start.type.ts',
          'src/main.ts',
        ],
        from: 'src/_src@shared/_types/_types@shared/_types/nested.type.ts',
        importIndex: 0,
        to: 'src/main.ts',
      },
      {
        from: 'src/_src@shared/_types/start.type.ts',
        importIndex: 0,
        to: 'src/main.ts',
      },
      {
        from: 'src/_src@shared/_types/start.type.ts',
        importIndex: 1,
        to: 'src/main.ts',
      },
    ]);
  });
});
