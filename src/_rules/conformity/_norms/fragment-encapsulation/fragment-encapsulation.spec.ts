import { describe, expect, it } from 'vitest';

import type {
  TDependencyGraph,
  TEdgeMetadata,
  TInventory,
  TInventoryItem,
  TItemClassification,
  TLogicalDomainKind,
  TTaxonomyModel,
  TVerificationModel,
} from '../../_conformity@shared/_types/verification-model.type.js';

import { verificationModel } from '../_norms@shared/_mocks/verification-model.mock.js';
import { verifyFragmentEncapsulation } from './fragment-encapsulation.norm.js';

type TModelEntry = {
  readonly depth: number;
  readonly domainKind?: TLogicalDomainKind;
  readonly id: number;
  readonly kind: 'directory' | 'file';
  readonly nodeKind?:
    | 'access-node'
    | 'fragment-node'
    | 'master-node'
    | 'root-node';
  readonly parentId: null | number;
  readonly path: string;
  readonly preorderEnd: number;
  readonly preorderStart: number;
  readonly treeOrigin?: string;
};

const buildTestModel = (
  entries: readonly TModelEntry[],
  edges: readonly TEdgeMetadata[]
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
      treeOrigin: entry.treeOrigin ?? 'src',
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
  const base = verificationModel();

  const graph: TDependencyGraph = {
    ...base.graph,
    edgeCount: edges.length,
    edgeMetadata: edges,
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
  specifier: string,
  importIndex = 0
): TEdgeMetadata => ({
  aliasAlternatives: [],
  aliasUsed: null,
  destinationPath: to,
  importIndex,
  isTypeOnly: false,
  position: { column: 1, line: importIndex + 1 },
  sourcePath: from,
  specifier,
  syntaxKind: 'named-import',
});

describe('verifyFragmentEncapsulation', () => {
  it('returns no outcomes when fragments are imported through their access node', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 4,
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
        domainKind: 'category',
        id: 2,
        kind: 'directory',
        parentId: 0,
        path: 'src/_utils',
        preorderEnd: 4,
        preorderStart: 2,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 3,
        kind: 'directory',
        parentId: 2,
        path: 'src/_utils/widget',
        preorderEnd: 4,
        preorderStart: 3,
      },
      {
        depth: 3,
        id: 4,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 3,
        path: 'src/_utils/widget/index.ts',
        preorderEnd: 4,
        preorderStart: 4,
      },
    ];
    const model = buildTestModel(entries, [
      createEdge(
        'src/main.ts',
        'src/_utils/widget/index.ts',
        './_utils/widget/index.js'
      ),
    ]);

    expect(verifyFragmentEncapsulation(model)).toEqual([]);
  });

  it('rejects direct import of Master node and Fragment node by authorized consumers', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 6,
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
        domainKind: 'category',
        id: 2,
        kind: 'directory',
        parentId: 0,
        path: 'src/_utils',
        preorderEnd: 6,
        preorderStart: 2,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 3,
        kind: 'directory',
        parentId: 2,
        path: 'src/_utils/widget',
        preorderEnd: 6,
        preorderStart: 3,
      },
      {
        depth: 3,
        id: 4,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 3,
        path: 'src/_utils/widget/index.ts',
        preorderEnd: 4,
        preorderStart: 4,
      },
      {
        depth: 3,
        id: 5,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 3,
        path: 'src/_utils/widget/widget.util.ts',
        preorderEnd: 5,
        preorderStart: 5,
      },
      {
        depth: 3,
        id: 6,
        kind: 'file',
        nodeKind: 'fragment-node',
        parentId: 3,
        path: 'src/_utils/widget/widget.type.ts',
        preorderEnd: 6,
        preorderStart: 6,
      },
    ];
    const model = buildTestModel(entries, [
      createEdge(
        'src/main.ts',
        'src/_utils/widget/widget.util.ts',
        './_utils/widget/widget.util.js',
        0
      ),
      createEdge(
        'src/main.ts',
        'src/_utils/widget/widget.type.ts',
        './_utils/widget/widget.type.js',
        1
      ),
    ]);

    const outcomes = verifyFragmentEncapsulation(model);
    expect(outcomes).toEqual([
      expect.objectContaining({
        constraint: 'dependency/fragment-encapsulation',
        element: 'src/main.ts',
        from: 'src/main.ts',
        to: 'src/_utils/widget/widget.util.ts',
      }),
      expect.objectContaining({
        constraint: 'dependency/fragment-encapsulation',
        element: 'src/main.ts',
        from: 'src/main.ts',
        to: 'src/_utils/widget/widget.type.ts',
      }),
    ]);
  });

  it('does not report fragment-encapsulation when importing an internal Sub-Fragment index.ts from outside', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 7,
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
        domainKind: 'category',
        id: 2,
        kind: 'directory',
        parentId: 0,
        path: 'src/_components',
        preorderEnd: 7,
        preorderStart: 2,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 3,
        kind: 'directory',
        parentId: 2,
        path: 'src/_components/button',
        preorderEnd: 7,
        preorderStart: 3,
      },
      {
        depth: 3,
        id: 4,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 3,
        path: 'src/_components/button/index.ts',
        preorderEnd: 4,
        preorderStart: 4,
      },
      {
        depth: 3,
        domainKind: 'category',
        id: 5,
        kind: 'directory',
        parentId: 3,
        path: 'src/_components/button/_utils',
        preorderEnd: 7,
        preorderStart: 5,
      },
      {
        depth: 4,
        domainKind: 'fragment',
        id: 6,
        kind: 'directory',
        parentId: 5,
        path: 'src/_components/button/_utils/helper',
        preorderEnd: 7,
        preorderStart: 6,
      },
      {
        depth: 5,
        id: 7,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 6,
        path: 'src/_components/button/_utils/helper/index.ts',
        preorderEnd: 7,
        preorderStart: 7,
      },
    ];
    const model = buildTestModel(entries, [
      createEdge(
        'src/main.ts',
        'src/_components/button/_utils/helper/index.ts',
        './_components/button/_utils/helper/index.js'
      ),
    ]);

    expect(verifyFragmentEncapsulation(model)).toEqual([]);
  });

  it('rejects an import when directory resolves to Master instead of index.ts', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 4,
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
        domainKind: 'category',
        id: 2,
        kind: 'directory',
        parentId: 0,
        path: 'src/_utils',
        preorderEnd: 4,
        preorderStart: 2,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 3,
        kind: 'directory',
        parentId: 2,
        path: 'src/_utils/widget',
        preorderEnd: 4,
        preorderStart: 3,
      },
      {
        depth: 3,
        id: 4,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 3,
        path: 'src/_utils/widget/widget.util.ts',
        preorderEnd: 4,
        preorderStart: 4,
      },
    ];
    const model = buildTestModel(entries, [
      createEdge(
        'src/main.ts',
        'src/_utils/widget/widget.util.ts',
        './_utils/widget'
      ),
    ]);

    const outcomes = verifyFragmentEncapsulation(model);
    expect(outcomes).toEqual([
      expect.objectContaining({
        constraint: 'dependency/fragment-encapsulation',
        element: 'src/main.ts',
        specifier: './_utils/widget',
        to: 'src/_utils/widget/widget.util.ts',
      }),
    ]);
  });

  it('ignores internal edges within the same Fragment', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 4,
        preorderStart: 0,
      },
      {
        depth: 1,
        domainKind: 'category',
        id: 1,
        kind: 'directory',
        parentId: 0,
        path: 'src/_utils',
        preorderEnd: 4,
        preorderStart: 1,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 2,
        kind: 'directory',
        parentId: 1,
        path: 'src/_utils/widget',
        preorderEnd: 4,
        preorderStart: 2,
      },
      {
        depth: 3,
        id: 3,
        kind: 'file',
        nodeKind: 'access-node',
        parentId: 2,
        path: 'src/_utils/widget/index.ts',
        preorderEnd: 3,
        preorderStart: 3,
      },
      {
        depth: 3,
        id: 4,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 2,
        path: 'src/_utils/widget/widget.util.ts',
        preorderEnd: 4,
        preorderStart: 4,
      },
    ];
    const model = buildTestModel(entries, [
      createEdge(
        'src/_utils/widget/index.ts',
        'src/_utils/widget/widget.util.ts',
        './widget.util.js'
      ),
    ]);

    expect(verifyFragmentEncapsulation(model)).toEqual([]);
  });

  it('ignores edges crossing between different Fractal Trees', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 2,
        preorderStart: 0,
        treeOrigin: 'src',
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
        treeOrigin: 'src',
      },
      {
        depth: 0,
        id: 2,
        kind: 'directory',
        parentId: null,
        path: 'lib',
        preorderEnd: 4,
        preorderStart: 2,
        treeOrigin: 'lib',
      },
      {
        depth: 1,
        domainKind: 'fragment',
        id: 3,
        kind: 'directory',
        parentId: 2,
        path: 'lib/widget',
        preorderEnd: 4,
        preorderStart: 3,
        treeOrigin: 'lib',
      },
      {
        depth: 2,
        id: 4,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 3,
        path: 'lib/widget/widget.util.ts',
        preorderEnd: 4,
        preorderStart: 4,
        treeOrigin: 'lib',
      },
    ];
    const model = buildTestModel(entries, [
      createEdge(
        'src/main.ts',
        'lib/widget/widget.util.ts',
        '../lib/widget/widget.util.js'
      ),
    ]);

    expect(verifyFragmentEncapsulation(model)).toEqual([]);
  });

  it('maintains deterministic outcome ordering under any permutation of input edges', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 6,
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
        domainKind: 'category',
        id: 2,
        kind: 'directory',
        parentId: 0,
        path: 'src/_utils',
        preorderEnd: 6,
        preorderStart: 2,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 3,
        kind: 'directory',
        parentId: 2,
        path: 'src/_utils/widget',
        preorderEnd: 4,
        preorderStart: 3,
      },
      {
        depth: 3,
        id: 4,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 3,
        path: 'src/_utils/widget/widget.util.ts',
        preorderEnd: 4,
        preorderStart: 4,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 5,
        kind: 'directory',
        parentId: 2,
        path: 'src/_utils/other',
        preorderEnd: 6,
        preorderStart: 5,
      },
      {
        depth: 3,
        id: 6,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 5,
        path: 'src/_utils/other/other.util.ts',
        preorderEnd: 6,
        preorderStart: 6,
      },
    ];
    const edgeA = createEdge(
      'src/main.ts',
      'src/_utils/widget/widget.util.ts',
      './_utils/widget/widget.util.js',
      0
    );
    const edgeB = createEdge(
      'src/main.ts',
      'src/_utils/other/other.util.ts',
      './_utils/other/other.util.js',
      1
    );

    const modelNormal = buildTestModel(entries, [edgeA, edgeB]);
    const modelReversed = buildTestModel(entries, [edgeB, edgeA]);

    const outcomesNormal = verifyFragmentEncapsulation(modelNormal);
    const outcomesReversed = verifyFragmentEncapsulation(modelReversed);

    expect(outcomesNormal).toEqual(outcomesReversed);
  });

  it('does not mutate the verification model', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 4,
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
        domainKind: 'category',
        id: 2,
        kind: 'directory',
        parentId: 0,
        path: 'src/_utils',
        preorderEnd: 4,
        preorderStart: 2,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 3,
        kind: 'directory',
        parentId: 2,
        path: 'src/_utils/widget',
        preorderEnd: 4,
        preorderStart: 3,
      },
      {
        depth: 3,
        id: 4,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 3,
        path: 'src/_utils/widget/widget.util.ts',
        preorderEnd: 4,
        preorderStart: 4,
      },
    ];
    const model = buildTestModel(entries, [
      createEdge(
        'src/main.ts',
        'src/_utils/widget/widget.util.ts',
        './_utils/widget/widget.util.js'
      ),
    ]);

    const snapshot = JSON.stringify(model);
    verifyFragmentEncapsulation(model);
    expect(JSON.stringify(model)).toBe(snapshot);
  });

  it('ignores missing destinations, root-level files without parent, and non-fragment parents', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: null,
        path: 'src/root-master.ts',
        preorderEnd: 0,
        preorderStart: 0,
      },
      {
        depth: 0,
        domainKind: 'category',
        id: 1,
        kind: 'directory',
        parentId: null,
        path: 'src/_utils',
        preorderEnd: 2,
        preorderStart: 1,
      },
      {
        depth: 1,
        id: 2,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 1,
        path: 'src/_utils/loose.util.ts',
        preorderEnd: 2,
        preorderStart: 2,
      },
      {
        depth: 0,
        id: 3,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 99,
        path: 'src/orphan.util.ts',
        preorderEnd: 3,
        preorderStart: 3,
      },
      {
        depth: 0,
        id: 4,
        kind: 'file',
        nodeKind: 'root-node',
        parentId: null,
        path: 'src/main.ts',
        preorderEnd: 4,
        preorderStart: 4,
      },
    ];
    const model = buildTestModel(entries, [
      createEdge('src/main.ts', 'src/missing.ts', './missing.js'),
      createEdge('src/main.ts', 'src/root-master.ts', './root-master.js'),
      createEdge(
        'src/main.ts',
        'src/_utils/loose.util.ts',
        './_utils/loose.util.js'
      ),
      createEdge('src/main.ts', 'src/orphan.util.ts', './orphan.util.js'),
    ]);

    expect(verifyFragmentEncapsulation(model)).toEqual([]);
  });

  it('exempts direct self-loops, Private Categories, and Fractal Branches inside the Fragment while rejecting misplaced sub-domains', () => {
    const entries: TModelEntry[] = [
      {
        depth: 0,
        id: 0,
        kind: 'directory',
        parentId: null,
        path: 'src',
        preorderEnd: 13,
        preorderStart: 0,
      },
      {
        depth: 1,
        domainKind: 'category',
        id: 1,
        kind: 'directory',
        parentId: 0,
        path: 'src/_components',
        preorderEnd: 13,
        preorderStart: 1,
      },
      {
        depth: 2,
        domainKind: 'fragment',
        id: 2,
        kind: 'directory',
        parentId: 1,
        path: 'src/_components/table',
        preorderEnd: 13,
        preorderStart: 2,
      },
      {
        depth: 3,
        id: 3,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 2,
        path: 'src/_components/table/table.component.tsx',
        preorderEnd: 3,
        preorderStart: 3,
      },
      {
        depth: 3,
        domainKind: 'category',
        id: 4,
        kind: 'directory',
        parentId: 2,
        path: 'src/_components/table/_utils',
        preorderEnd: 5,
        preorderStart: 4,
      },
      {
        depth: 4,
        id: 5,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 4,
        path: 'src/_components/table/_utils/helper.util.ts',
        preorderEnd: 5,
        preorderStart: 5,
      },
      {
        depth: 3,
        domainKind: 'fractal-branch',
        id: 6,
        kind: 'directory',
        parentId: 2,
        path: 'src/_components/table/_table@shared',
        preorderEnd: 8,
        preorderStart: 6,
      },
      {
        depth: 4,
        domainKind: 'category',
        id: 7,
        kind: 'directory',
        parentId: 6,
        path: 'src/_components/table/_table@shared/_types',
        preorderEnd: 8,
        preorderStart: 7,
      },
      {
        depth: 5,
        id: 8,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 7,
        path: 'src/_components/table/_table@shared/_types/sort.type.ts',
        preorderEnd: 8,
        preorderStart: 8,
      },
      {
        depth: 3,
        id: 9,
        kind: 'directory',
        parentId: 2,
        path: 'src/_components/table/sub',
        preorderEnd: 10,
        preorderStart: 9,
      },
      {
        depth: 4,
        id: 10,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 9,
        path: 'src/_components/table/sub/sub.util.ts',
        preorderEnd: 10,
        preorderStart: 10,
      },
      {
        depth: 3,
        domainKind: 'layer',
        id: 11,
        kind: 'directory',
        parentId: 2,
        path: 'src/_components/table/_layer',
        preorderEnd: 13,
        preorderStart: 11,
      },
      {
        depth: 4,
        id: 12,
        kind: 'file',
        nodeKind: 'master-node',
        parentId: 11,
        path: 'src/_components/table/_layer/layer.util.ts',
        preorderEnd: 12,
        preorderStart: 12,
      },
    ];

    const model = buildTestModel(entries, [
      createEdge(
        'src/_components/table/table.component.tsx',
        'src/_components/table/table.component.tsx',
        './table.component.js',
        0
      ),
      createEdge(
        'src/_components/table/_utils/helper.util.ts',
        'src/_components/table/table.component.tsx',
        '../table.component.js',
        1
      ),
      createEdge(
        'src/_components/table/_table@shared/_types/sort.type.ts',
        'src/_components/table/table.component.tsx',
        '../../table.component.js',
        2
      ),
      createEdge(
        'src/_components/table/sub/sub.util.ts',
        'src/_components/table/table.component.tsx',
        '../table.component.js',
        3
      ),
      createEdge(
        'src/_components/table/_layer/layer.util.ts',
        'src/_components/table/table.component.tsx',
        '../table.component.js',
        4
      ),
    ]);

    const outcomes = verifyFragmentEncapsulation(model);
    expect(outcomes).toEqual([
      expect.objectContaining({
        constraint: 'dependency/fragment-encapsulation',
        from: 'src/_components/table/_layer/layer.util.ts',
        to: 'src/_components/table/table.component.tsx',
      }),
      expect.objectContaining({
        constraint: 'dependency/fragment-encapsulation',
        from: 'src/_components/table/sub/sub.util.ts',
        to: 'src/_components/table/table.component.tsx',
      }),
    ]);
  });
});
