import { describe, expect, it } from 'vitest';

import type {
  TEffectiveTree,
  TItemClassification,
} from '../../../../_conformity@shared/_types/verification-model.type.js';
import type { TTreeBuild } from '../../_classify-taxonomy@shared/_types/classify-taxonomy.type.js';

import { verifyClassificationReferences } from './verify-classification-references.util.js';

const classificationOf = (
  path: string,
  domainKind: TItemClassification['domainKind'],
  nodeKind: TItemClassification['nodeKind'],
  entryKind: TItemClassification['entryKind'] = domainKind === null
    ? 'file'
    : 'directory'
): TItemClassification => ({
  domainKind,
  entryKind,
  fragmentInternalRank: null,
  imposedRoleName: null,
  itemId: 1,
  nodeKind,
  path,
  relationalQualifications: {
    isParentCategory: false,
    isPathFragment: false,
    isPrivateCategory: false,
    isSubFragment: false,
    isSubLayer: false,
    parentFragmentPath: null,
  },
  role: { kind: 'absent', roleName: null },
});

const treeOf = (overrides: Partial<TEffectiveTree>): TEffectiveTree => ({
  catalog: {
    categoryToRole: new Map([
      [
        '_apis',
        {
          allowMultipleSymbols: false,
          category: '_apis',
          form: 'fragments',
          implicitExtensions: [],
          name: 'api',
          rank: 1,
        },
      ],
      [
        '_types',
        {
          allowMultipleSymbols: true,
          category: '_types',
          form: 'category-nodes',
          implicitExtensions: [],
          name: 'type',
          rank: 0,
        },
      ],
    ]),
    extensionToRole: new Map(),
    roles: [],
    subGraphRoles: [],
    topRank: 2,
  },
  externalDependencyPairs: [],
  foreignDomains: [],
  foreignNodes: { families: [], individualPaths: [] },
  horizontalHierarchies: [],
  horizontalHierarchyModels: [],
  mimeticPathStructures: [],
  originKind: 'root-layer',
  originPath: 'src',
  publicRootNodes: [],
  rootFragments: [],
  treeDependencyPairs: [],
  ...overrides,
});

const buildOf = (
  mimeticPropertyPaths: ReadonlyMap<string, string>
): TTreeBuild => ({
  context: {
    baseDirectory: '/repo',
    catalog: treeOf({}).catalog,
    foreignDomainPaths: new Set(),
    foreignNodePaths: new Set(),
    getRoleFromName: () => ({ kind: 'absent', roleName: null }),
    mimeticPaths: new Set(),
    originKind: 'root-layer',
    originPath: 'src',
    rootFragmentPaths: new Set(),
    rootNodePaths: new Set(),
  },
  mimeticPropertyPaths,
  outcomes: [],
  rootFragmentPropertyPaths: new Map(),
  rootNodePropertyPaths: new Map(),
});

describe('verifyClassificationReferences', () => {
  it('verifies mimetic paths, external dependency sources, and public root nodes', () => {
    const classifications = [
      classificationOf('src/_apis', 'category', null),
      classificationOf('src/_types', 'category', null),
      classificationOf('src/_foreign', 'foreign-domain', null),
      classificationOf('src/undeclared', null, null, 'directory'),
      classificationOf('src/_apis/get-user/index.ts', null, 'access-node'),
      classificationOf(
        'src/_apis/get-user/get-user.api.ts',
        null,
        'master-node'
      ),
      classificationOf('src/README.md', null, 'foreign-node'),
      classificationOf('src/unclassified.ts', null, null, 'file'),
      classificationOf('src/main.ts', null, 'root-node'),
    ];
    const tree = treeOf({
      externalDependencyPairs: [
        { from: 'src/_apis/get-user/index.ts', to: 'legacy-a.ts' },
        { from: 'src/_apis/get-user/index.ts', to: 'legacy-b.ts' },
        { from: 'src/main.ts', to: 'legacy.ts' },
        { from: 'src/missing.ts', to: 'legacy.ts' },
        { from: 'src/_apis', to: 'legacy.ts' },
        { from: 'src/_foreign', to: 'legacy.ts' },
        { from: 'src/undeclared', to: 'legacy.ts' },
        { from: 'src/README.md', to: 'legacy.ts' },
        { from: 'src/unclassified.ts', to: 'legacy.ts' },
        { from: 'src/_apis/get-user/get-user.api.ts', to: 'legacy.ts' },
      ],
      publicRootNodes: [
        'src/main.ts',
        'src/_apis/get-user/index.ts',
        'src/absent.ts',
      ],
    });
    const outcomes = verifyClassificationReferences(
      classifications,
      tree,
      0,
      buildOf(
        new Map([
          ['missing', 'trees[0].mimeticPathStructures[1].paths[0]'],
          ['src/_apis', 'trees[0].mimeticPathStructures[0].paths[0]'],
          ['src/_types', 'trees[0].mimeticPathStructures[0].paths[1]'],
        ])
      )
    );
    expect(
      outcomes.map((outcome) => `${outcome.constraint}|${outcome.element}`)
    ).toEqual([
      'configuration/incompatible-mimetic-designation|src/_types',
      'configuration/invalid-external-dependency-source|src/_apis/get-user/index.ts',
      'configuration/invalid-external-dependency-source|src/_foreign',
      'configuration/invalid-external-dependency-source|src/undeclared',
      'configuration/invalid-external-dependency-source|src/README.md',
      'configuration/invalid-external-dependency-source|src/unclassified.ts',
      'configuration/invalid-public-root-node|src/_apis/get-user/index.ts',
    ]);
  });
});
