import { describe, expect, it } from 'vitest';

import type { TSourceLocation } from '../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TDependencyGraph,
  TEdgeMetadata,
  TEffectiveOrientedPair,
  TEffectiveTree,
  TInventory,
  TInventoryItem,
  TItemClassification,
  TLibraryImport,
  TNodeKind,
  TTaxonomyModel,
  TVerificationModel,
  TVertexNature,
} from '../../_conformity@shared/_types/verification-model.type.js';

import { verificationModel } from '../_norms@shared/_mocks/verification-model.mock.js';
import { verifyExternalDependencies } from './external-dependencies.norm.js';

type TModelItemSpec = {
  readonly id: number;
  readonly isSymlink?: boolean;
  readonly nodeKind: null | TNodeKind;
  readonly path: string;
  readonly realPath?: string;
  readonly treeOrigin?: null | string;
};

type TVertexSpec = {
  readonly nature: TVertexNature;
  readonly path: string;
};

const createTree = (
  originPath: string,
  externalDependencyPairs: readonly TEffectiveOrientedPair[] = []
): TEffectiveTree => ({
  catalog: {
    categoryToRole: new Map(),
    extensionToRole: new Map(),
    roles: [],
    subGraphRoles: [],
    topRank: 0,
  },
  externalDependencyPairs,
  foreignDomains: [],
  foreignNodes: { families: [], individualPaths: [] },
  horizontalHierarchies: [],
  horizontalHierarchyModels: [],
  mimeticPathStructures: [],
  originKind: 'root-fragment',
  originPath,
  publicRootNodes: [],
  rootFragments: [],
  treeDependencyPairs: [],
});

const DEFAULT_POSITION: TSourceLocation = { column: 1, line: 1 };

const createEdge = (
  from: string,
  to: string,
  specifier = '../outside.js',
  importIndex = 0,
  position: TSourceLocation = DEFAULT_POSITION
): TEdgeMetadata => ({
  aliasAlternatives: [],
  aliasUsed: null,
  destinationPath: to,
  importIndex,
  isTypeOnly: false,
  position,
  sourcePath: from,
  specifier,
  syntaxKind: 'side-effect-import',
});

const buildVerificationModel = (parameters: {
  readonly edges: readonly TEdgeMetadata[];
  readonly items: readonly TModelItemSpec[];
  readonly libraryImports?: readonly TLibraryImport[];
  readonly trees: readonly TEffectiveTree[];
  readonly vertices: readonly TVertexSpec[];
}): TVerificationModel => {
  const base = verificationModel();

  const inventoryItems: TInventoryItem[] = [];
  const pathToId = new Map<string, number>();
  const realPathToId = new Map<string, number>();
  const byItemId = new Map<number, TItemClassification>();
  const byPath = new Map<string, TItemClassification>();
  const classifications: TItemClassification[] = [];

  for (const item of parameters.items) {
    const invItem: TInventoryItem = {
      depth: 1,
      id: item.id,
      isSymlink: item.isSymlink ?? false,
      kind: 'file',
      parentId: 0,
      path: item.path,
      preorderEnd: item.id,
      preorderStart: item.id,
      realPath: item.realPath ?? item.path,
      treeOrigin: item.treeOrigin === undefined ? 'src' : item.treeOrigin,
    };
    inventoryItems[item.id] = invItem;
    pathToId.set(item.path, item.id);
    realPathToId.set(item.path, item.id);

    const classification: TItemClassification = {
      domainKind: null,
      entryKind: 'file',
      fragmentInternalRank: null,
      imposedRoleName: null,
      itemId: item.id,
      nodeKind: item.nodeKind,
      path: item.path,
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
    byItemId.set(item.id, classification);
    byPath.set(item.path, classification);
    classifications.push(classification);
  }

  const inventory: TInventory = {
    items: inventoryItems,
    pathToId,
    realPathToId,
  };
  const taxonomy: TTaxonomyModel = { byItemId, byPath, classifications };

  const pathToVertex = new Map<string, number>();
  const vertexNatures: TVertexNature[] = [];
  const vertexToPath: string[] = [];

  for (const [index, vertex] of parameters.vertices.entries()) {
    pathToVertex.set(vertex.path, index);
    vertexNatures.push(vertex.nature);
    vertexToPath.push(vertex.path);
  }

  const graph: TDependencyGraph = {
    columnTargets: new Int32Array(0),
    edgeCount: parameters.edges.length,
    edgeMetadata: parameters.edges,
    edgesBySourcePath: new Map(),
    libraryImports: parameters.libraryImports ?? [],
    libraryImportsBySourcePath: new Map(),
    pathToVertex,
    rowOffsets: new Int32Array(0),
    vertexCount: parameters.vertices.length,
    vertexNatures,
    vertexToPath,
  };

  return {
    ...base,
    basis: {
      ...base.basis,
      declarations: {
        ...base.basis.declarations,
        trees: parameters.trees,
      },
      inventory,
    },
    graph,
    taxonomy,
  };
};

describe('verifyExternalDependencies', () => {
  const commonItems: readonly TModelItemSpec[] = [
    { id: 0, nodeKind: 'root-node', path: 'src/high.ts', treeOrigin: 'src' },
    { id: 1, nodeKind: 'root-node', path: 'src/low.ts', treeOrigin: 'src' },
    {
      id: 2,
      nodeKind: 'access-node',
      path: 'src/_utils/widget/index.ts',
      treeOrigin: 'src',
    },
    {
      id: 3,
      nodeKind: 'master-node',
      path: 'src/_utils/widget/widget.util.ts',
      treeOrigin: 'src',
    },
    {
      id: 4,
      nodeKind: 'category-node',
      path: 'src/_types/gateway.type.ts',
      treeOrigin: 'src',
    },
    { id: 5, nodeKind: 'root-node', path: 'src/main.ts', treeOrigin: 'src' },
    { id: 6, nodeKind: null, path: 'outside.ts', treeOrigin: null },
    { id: 7, nodeKind: null, path: 'other.ts', treeOrigin: null },
  ];

  const commonVertices: readonly TVertexSpec[] = [
    { nature: { inventoryId: 0, kind: 'tree-node' }, path: 'src/high.ts' },
    { nature: { inventoryId: 1, kind: 'tree-node' }, path: 'src/low.ts' },
    {
      nature: { inventoryId: 2, kind: 'tree-node' },
      path: 'src/_utils/widget/index.ts',
    },
    {
      nature: { inventoryId: 3, kind: 'tree-node' },
      path: 'src/_utils/widget/widget.util.ts',
    },
    {
      nature: { inventoryId: 4, kind: 'tree-node' },
      path: 'src/_types/gateway.type.ts',
    },
    { nature: { inventoryId: 5, kind: 'tree-node' }, path: 'src/main.ts' },
    { nature: { kind: 'external-local-file' }, path: 'outside.ts' },
    { nature: { kind: 'external-local-file' }, path: 'other.ts' },
  ];

  it('forbids external local import without authorization', () => {
    const model = buildVerificationModel({
      edges: [createEdge('src/high.ts', 'outside.ts')],
      items: commonItems,
      trees: [createTree('src', [])],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toEqual({
      constraint: 'dependency/external-dependencies',
      element: 'src/high.ts',
      family: 'dependency',
      from: 'src/high.ts',
      importIndex: 0,
      message:
        "'src/high.ts' imports 'outside.ts' through '../outside.js': a local file outside all Fractal Trees is importable only with an externalDependencies authorization of this source",
      normativeReference: 'FAF §7.3',
      position: { column: 1, line: 1 },
      specifier: '../outside.js',
      to: 'outside.ts',
    });
  });

  it('admits authorized external local import from a non-Access Node', () => {
    const model = buildVerificationModel({
      edges: [createEdge('src/high.ts', 'outside.ts')],
      items: commonItems,
      trees: [createTree('src', [{ from: 'src/high.ts', to: 'outside.ts' }])],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toEqual([]);
  });

  it('forbids external local import authorized for another node only', () => {
    const model = buildVerificationModel({
      edges: [createEdge('src/high.ts', 'outside.ts')],
      items: commonItems,
      trees: [createTree('src', [{ from: 'src/low.ts', to: 'outside.ts' }])],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toEqual(
      expect.objectContaining({
        constraint: 'dependency/external-dependencies',
        from: 'src/high.ts',
      })
    );
  });

  it('forbids external local import authorized toward a different path only', () => {
    const model = buildVerificationModel({
      edges: [createEdge('src/high.ts', 'outside.ts')],
      items: commonItems,
      trees: [createTree('src', [{ from: 'src/high.ts', to: 'other.ts' }])],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toEqual(
      expect.objectContaining({
        constraint: 'dependency/external-dependencies',
        to: 'outside.ts',
      })
    );
  });

  it('excludes Access Node from external dependencies (FAF §7.3)', () => {
    const model = buildVerificationModel({
      edges: [createEdge('src/_utils/widget/index.ts', 'outside.ts')],
      items: commonItems,
      trees: [
        createTree('src', [
          { from: 'src/_utils/widget/index.ts', to: 'outside.ts' },
        ]),
      ],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toEqual([]);
  });

  it('adversarial: external library and workspace package in the same file', () => {
    const libraryImport: TLibraryImport = {
      aliasAlternatives: [],
      aliasUsed: null,
      importIndex: 1,
      isTypeOnly: false,
      packageName: 'node:path',
      position: { column: 1, line: 2 },
      sourcePath: 'src/high.ts',
      specifier: 'node:path',
      syntaxKind: 'side-effect-import',
    };

    const model = buildVerificationModel({
      edges: [createEdge('src/high.ts', 'outside.ts', '#workspace', 0)],
      items: commonItems,
      libraryImports: [libraryImport],
      trees: [createTree('src', [])],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toEqual({
      constraint: 'dependency/external-dependencies',
      element: 'src/high.ts',
      family: 'dependency',
      from: 'src/high.ts',
      importIndex: 0,
      message:
        "'src/high.ts' imports 'outside.ts' through '#workspace': a local file outside all Fractal Trees is importable only with an externalDependencies authorization of this source",
      normativeReference: 'FAF §7.3',
      position: { column: 1, line: 1 },
      specifier: '#workspace',
      to: 'outside.ts',
    });
  });

  it('adversarial: Fragment gateway authorized while caller is not', () => {
    const model = buildVerificationModel({
      edges: [
        createEdge('src/main.ts', 'outside.ts', '../outside.js', 1, {
          column: 1,
          line: 2,
        }),
        createEdge(
          'src/_utils/widget/widget.util.ts',
          'outside.ts',
          '../../../outside.js',
          0,
          { column: 1, line: 1 }
        ),
      ],
      items: commonItems,
      trees: [
        createTree('src', [
          { from: 'src/_utils/widget/widget.util.ts', to: 'outside.ts' },
        ]),
      ],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toEqual({
      constraint: 'dependency/external-dependencies',
      element: 'src/main.ts',
      family: 'dependency',
      from: 'src/main.ts',
      importIndex: 1,
      message:
        "'src/main.ts' imports 'outside.ts' through '../outside.js': a local file outside all Fractal Trees is importable only with an externalDependencies authorization of this source",
      normativeReference: 'FAF §7.3',
      position: { column: 1, line: 2 },
      specifier: '../outside.js',
      to: 'outside.ts',
    });
  });

  it('adversarial: Category Node gateway authorized while caller is not', () => {
    const model = buildVerificationModel({
      edges: [
        createEdge('src/main.ts', 'outside.ts', '../outside.js', 1, {
          column: 1,
          line: 2,
        }),
        createEdge(
          'src/_types/gateway.type.ts',
          'outside.ts',
          '../../outside.js',
          0,
          { column: 1, line: 1 }
        ),
      ],
      items: commonItems,
      trees: [
        createTree('src', [
          { from: 'src/_types/gateway.type.ts', to: 'outside.ts' },
        ]),
      ],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toEqual({
      constraint: 'dependency/external-dependencies',
      element: 'src/main.ts',
      family: 'dependency',
      from: 'src/main.ts',
      importIndex: 1,
      message:
        "'src/main.ts' imports 'outside.ts' through '../outside.js': a local file outside all Fractal Trees is importable only with an externalDependencies authorization of this source",
      normativeReference: 'FAF §7.3',
      position: { column: 1, line: 2 },
      specifier: '../outside.js',
      to: 'outside.ts',
    });
  });

  it('enforces multiple trees: Tree A authorization does not authorize Tree B egress', () => {
    const multiTreeItems: readonly TModelItemSpec[] = [
      { id: 0, nodeKind: 'root-node', path: 'app/main.ts', treeOrigin: 'app' },
      { id: 1, nodeKind: 'root-node', path: 'lib/main.ts', treeOrigin: 'lib' },
      { id: 2, nodeKind: null, path: 'outside.ts', treeOrigin: null },
    ];
    const multiTreeVertices: readonly TVertexSpec[] = [
      { nature: { inventoryId: 0, kind: 'tree-node' }, path: 'app/main.ts' },
      { nature: { inventoryId: 1, kind: 'tree-node' }, path: 'lib/main.ts' },
      { nature: { kind: 'external-local-file' }, path: 'outside.ts' },
    ];

    const model = buildVerificationModel({
      edges: [createEdge('lib/main.ts', 'outside.ts')],
      items: multiTreeItems,
      trees: [
        createTree('app', [{ from: 'lib/main.ts', to: 'outside.ts' }]),
        createTree('lib', []),
      ],
      vertices: multiTreeVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]).toEqual(
      expect.objectContaining({
        from: 'lib/main.ts',
      })
    );
  });

  it('guarantees deterministic ordering under edge permutation', () => {
    const edgeA = createEdge('src/a.ts', 'outside.ts', './out.js', 0, {
      column: 1,
      line: 1,
    });
    const edgeB = createEdge('src/b.ts', 'outside.ts', './out.js', 0, {
      column: 1,
      line: 1,
    });
    const edgeC = createEdge('src/b.ts', 'outside.ts', './out.js', 1, {
      column: 1,
      line: 5,
    });

    const items: readonly TModelItemSpec[] = [
      { id: 0, nodeKind: 'root-node', path: 'src/a.ts', treeOrigin: 'src' },
      { id: 1, nodeKind: 'root-node', path: 'src/b.ts', treeOrigin: 'src' },
      { id: 2, nodeKind: null, path: 'outside.ts', treeOrigin: null },
    ];
    const vertices: readonly TVertexSpec[] = [
      { nature: { inventoryId: 0, kind: 'tree-node' }, path: 'src/a.ts' },
      { nature: { inventoryId: 1, kind: 'tree-node' }, path: 'src/b.ts' },
      { nature: { kind: 'external-local-file' }, path: 'outside.ts' },
    ];

    const modelForward = buildVerificationModel({
      edges: [edgeA, edgeB, edgeC],
      items,
      trees: [createTree('src', [])],
      vertices,
    });
    const modelReversed = buildVerificationModel({
      edges: [edgeC, edgeB, edgeA],
      items,
      trees: [createTree('src', [])],
      vertices,
    });

    const outcomesForward = verifyExternalDependencies(modelForward);
    const outcomesReversed = verifyExternalDependencies(modelReversed);

    expect(outcomesForward).toEqual(outcomesReversed);
    expect(outcomesForward).toHaveLength(3);
    expect(outcomesForward).toEqual([
      expect.objectContaining({ from: 'src/a.ts', importIndex: 0 }),
      expect.objectContaining({ from: 'src/b.ts', importIndex: 0 }),
      expect.objectContaining({ from: 'src/b.ts', importIndex: 1 }),
    ]);
  });

  it('does not mutate the verification model', () => {
    const model = buildVerificationModel({
      edges: [createEdge('src/high.ts', 'outside.ts')],
      items: commonItems,
      trees: [createTree('src', [])],
      vertices: commonVertices,
    });

    const edgesBefore = [...model.graph.edgeMetadata];
    const treesBefore = [...model.basis.declarations.trees];
    const classificationsBefore = [...model.taxonomy.classifications];

    verifyExternalDependencies(model);

    expect(model.graph.edgeMetadata).toEqual(edgesBefore);
    expect(model.basis.declarations.trees).toEqual(treesBefore);
    expect(model.taxonomy.classifications).toEqual(classificationsBefore);
  });

  it('returns empty array when all edges are between tree nodes', () => {
    const model = buildVerificationModel({
      edges: [createEdge('src/high.ts', 'src/low.ts')],
      items: commonItems,
      trees: [createTree('src', [])],
      vertices: commonVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toEqual([]);
  });

  it('returns empty array when external file imports another external file', () => {
    const externalItems: readonly TModelItemSpec[] = [
      { id: 0, nodeKind: null, path: 'outside1.ts', treeOrigin: null },
      { id: 1, nodeKind: null, path: 'outside2.ts', treeOrigin: null },
    ];
    const externalVertices: readonly TVertexSpec[] = [
      { nature: { kind: 'external-local-file' }, path: 'outside1.ts' },
      { nature: { kind: 'external-local-file' }, path: 'outside2.ts' },
    ];

    const model = buildVerificationModel({
      edges: [createEdge('outside1.ts', 'outside2.ts')],
      items: externalItems,
      trees: [createTree('src', [])],
      vertices: externalVertices,
    });

    const outcomes = verifyExternalDependencies(model);

    expect(outcomes).toEqual([]);
  });

  it('ignores edges with missing graph vertices, missing inventory items, foreign sources, or null treeOrigin', () => {
    const items: readonly TModelItemSpec[] = [
      {
        id: 0,
        nodeKind: 'foreign-node',
        path: 'src/README.md',
        treeOrigin: 'src',
      },
      { id: 1, nodeKind: 'root-node', path: 'src/orphan.ts', treeOrigin: null },
      { id: 2, nodeKind: null, path: 'src/dir', treeOrigin: 'src' },
      { id: 3, nodeKind: null, path: 'outside.ts', treeOrigin: null },
    ];
    const vertices: readonly TVertexSpec[] = [
      { nature: { inventoryId: 0, kind: 'tree-node' }, path: 'src/README.md' },
      { nature: { inventoryId: 1, kind: 'tree-node' }, path: 'src/orphan.ts' },
      { nature: { inventoryId: 2, kind: 'tree-node' }, path: 'src/dir' },
      {
        nature: { inventoryId: 99, kind: 'tree-node' },
        path: 'src/missing-inv.ts',
      },
      { nature: { kind: 'external-local-file' }, path: 'outside.ts' },
    ];

    const model = buildVerificationModel({
      edges: [
        createEdge('src/high.ts', 'missing.ts'),
        createEdge('src/missing-vertex.ts', 'outside.ts'),
        createEdge('src/README.md', 'outside.ts'),
        createEdge('src/orphan.ts', 'outside.ts'),
        createEdge('src/dir', 'outside.ts'),
        createEdge('src/missing-inv.ts', 'outside.ts'),
      ],
      items,
      trees: [createTree('src', [])],
      vertices,
    });

    expect(verifyExternalDependencies(model)).toEqual([]);
  });

  it('authorizes Logical Domain sources and external directory targets with segment-boundary matching', () => {
    const items: readonly TModelItemSpec[] = [
      {
        id: 0,
        nodeKind: 'master-node',
        path: 'src/_utils/legacy-client/legacy-client.util.ts',
        treeOrigin: 'src',
      },
      {
        id: 1,
        nodeKind: 'access-node',
        path: 'src/_utils/legacy-client/index.ts',
        treeOrigin: 'src',
      },
      {
        id: 2,
        nodeKind: 'master-node',
        path: 'src/_utils/legacy-client-other/legacy-client-other.util.ts',
        treeOrigin: 'src',
      },
      { id: 3, nodeKind: null, path: 'legacy/client.ts', treeOrigin: null },
      {
        id: 4,
        nodeKind: null,
        path: 'legacy/sub/helper.ts',
        treeOrigin: null,
      },
      {
        id: 5,
        nodeKind: null,
        path: 'legacy-other/client.ts',
        treeOrigin: null,
      },
    ];
    const vertices: readonly TVertexSpec[] = [
      {
        nature: { inventoryId: 0, kind: 'tree-node' },
        path: 'src/_utils/legacy-client/legacy-client.util.ts',
      },
      {
        nature: { inventoryId: 1, kind: 'tree-node' },
        path: 'src/_utils/legacy-client/index.ts',
      },
      {
        nature: { inventoryId: 2, kind: 'tree-node' },
        path: 'src/_utils/legacy-client-other/legacy-client-other.util.ts',
      },
      { nature: { kind: 'external-local-file' }, path: 'legacy/client.ts' },
      {
        nature: { kind: 'external-local-file' },
        path: 'legacy/sub/helper.ts',
      },
      {
        nature: { kind: 'external-local-file' },
        path: 'legacy-other/client.ts',
      },
    ];

    const model = buildVerificationModel({
      edges: [
        createEdge(
          'src/_utils/legacy-client/legacy-client.util.ts',
          'legacy/client.ts'
        ),
        createEdge(
          'src/_utils/legacy-client/legacy-client.util.ts',
          'legacy/sub/helper.ts'
        ),
        createEdge(
          'src/_utils/legacy-client/legacy-client.util.ts',
          'legacy-other/client.ts'
        ),
        createEdge(
          'src/_utils/legacy-client-other/legacy-client-other.util.ts',
          'legacy/client.ts'
        ),
        createEdge('src/_utils/legacy-client/index.ts', 'legacy/client.ts'),
      ],
      items,
      trees: [
        createTree('src', [{ from: 'src/_utils/legacy-client', to: 'legacy' }]),
      ],
      vertices,
    });

    expect(verifyExternalDependencies(model)).toEqual([
      expect.objectContaining({
        from: 'src/_utils/legacy-client-other/legacy-client-other.util.ts',
        to: 'legacy/client.ts',
      }),
      expect.objectContaining({
        from: 'src/_utils/legacy-client/legacy-client.util.ts',
        to: 'legacy-other/client.ts',
      }),
    ]);
  });

  it('authorizes dot tree origin when paired with an external target', () => {
    const items: readonly TModelItemSpec[] = [
      { id: 0, nodeKind: 'root-node', path: 'main.ts', treeOrigin: '.' },
      { id: 1, nodeKind: null, path: 'outside.ts', treeOrigin: null },
    ];
    const vertices: readonly TVertexSpec[] = [
      { nature: { inventoryId: 0, kind: 'tree-node' }, path: 'main.ts' },
      { nature: { kind: 'external-local-file' }, path: 'outside.ts' },
    ];

    const model = buildVerificationModel({
      edges: [createEdge('main.ts', 'outside.ts')],
      items,
      trees: [createTree('.', [{ from: '.', to: 'outside.ts' }])],
      vertices,
    });

    expect(verifyExternalDependencies(model)).toEqual([]);
  });

  it('authorizes external file and directory symlinks resolved to canonical realPath while rejecting non-external or unmatching targets', () => {
    const items: readonly TModelItemSpec[] = [
      { id: 0, nodeKind: 'root-node', path: 'src/high.ts', treeOrigin: 'src' },
      {
        id: 1,
        isSymlink: true,
        nodeKind: null,
        path: 'symlink.ts',
        realPath: 'real.ts',
        treeOrigin: null,
      },
      { id: 2, nodeKind: null, path: 'real.ts', treeOrigin: null },
      {
        id: 3,
        isSymlink: true,
        nodeKind: null,
        path: 'legacy-link',
        realPath: 'real-legacy',
        treeOrigin: null,
      },
      {
        id: 4,
        nodeKind: null,
        path: 'real-legacy/helper.ts',
        treeOrigin: null,
      },
      {
        id: 5,
        nodeKind: null,
        path: 'real-legacy-other/helper.ts',
        treeOrigin: null,
      },
      {
        id: 6,
        isSymlink: true,
        nodeKind: 'root-node',
        path: 'src/tree-link.ts',
        realPath: 'real-other.ts',
        treeOrigin: 'src',
      },
      { id: 7, nodeKind: null, path: 'real-other.ts', treeOrigin: null },
    ];
    const vertices: readonly TVertexSpec[] = [
      { nature: { inventoryId: 0, kind: 'tree-node' }, path: 'src/high.ts' },
      { nature: { kind: 'external-local-file' }, path: 'real.ts' },
      {
        nature: { kind: 'external-local-file' },
        path: 'real-legacy/helper.ts',
      },
      {
        nature: { kind: 'external-local-file' },
        path: 'real-legacy-other/helper.ts',
      },
      { nature: { kind: 'external-local-file' }, path: 'real-other.ts' },
    ];

    const model = buildVerificationModel({
      edges: [
        createEdge('src/high.ts', 'real.ts', '../symlink.js', 0),
        createEdge(
          'src/high.ts',
          'real-legacy/helper.ts',
          '../legacy-link/helper.js',
          1
        ),
        createEdge(
          'src/high.ts',
          'real-legacy-other/helper.ts',
          '../real-legacy-other/helper.js',
          2
        ),
        createEdge('src/high.ts', 'real-other.ts', './tree-link.js', 3),
      ],
      items,
      trees: [
        createTree('src', [
          { from: 'src/high.ts', to: 'symlink.ts' },
          { from: 'src/high.ts', to: 'legacy-link' },
          { from: 'src/high.ts', to: 'src/tree-link.ts' },
        ]),
      ],
      vertices,
    });

    const outcomes = verifyExternalDependencies(model);
    expect(outcomes).toHaveLength(2);
    expect(outcomes).toMatchObject([
      { to: 'real-legacy-other/helper.ts' },
      { to: 'real-other.ts' },
    ]);
  });
});
