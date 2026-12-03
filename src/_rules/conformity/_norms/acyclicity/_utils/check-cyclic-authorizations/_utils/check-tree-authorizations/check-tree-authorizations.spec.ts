import { describe, expect, it } from 'vitest';

import type { TAcyclicityOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TEffectiveTree,
  TVerificationModel,
} from '../../../../../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { verificationModel } from '../../../../../_norms@shared/_mocks/verification-model.mock.js';
import { checkTreeAuthorizations } from './check-tree-authorizations.util.js';

const createTreeDeclaration = ({
  originPath,
  treeDependencyPairs = [],
}: {
  readonly originPath: string;
  readonly treeDependencyPairs?: readonly {
    readonly from: string;
    readonly to: string;
  }[];
}): TEffectiveTree => ({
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
  originPath,
  publicRootNodes: [],
  rootFragments: [],
  treeDependencyPairs,
});

describe('checkTreeAuthorizations', () => {
  it('detects unexercised reciprocal tree dependencies declared in reverse order and skips external items', () => {
    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [
            createTreeDeclaration({
              originPath: 'b',
              treeDependencyPairs: [{ from: 'b', to: 'a' }],
            }),
            createTreeDeclaration({
              originPath: 'a',
              treeDependencyPairs: [{ from: 'a', to: 'b' }],
            }),
          ],
        },
        inventory: {
          items: [
            {
              depth: 1,
              id: 0,
              isSymlink: false,
              kind: 'file',
              parentId: null,
              path: 'external.ts',
              preorderEnd: 0,
              preorderStart: 0,
              realPath: '/workspace/external.ts',
              treeOrigin: null,
            },
          ],
          pathToId: new Map([['external.ts', 0]]),
          realPathToId: new Map([['/workspace/external.ts', 0]]),
        },
      },
    };

    const outcomes = checkTreeAuthorizations(model, []);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]?.constraint).toBe(
      'unverified/cyclic-tree-authorization'
    );
    expect(outcomes[0]?.element).toBe('a');
  });

  it('suppresses outcome when tree cycle is exercised in code', () => {
    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [
            createTreeDeclaration({
              originPath: 'a',
              treeDependencyPairs: [{ from: 'a', to: 'b' }],
            }),
            createTreeDeclaration({
              originPath: 'b',
              treeDependencyPairs: [{ from: 'b', to: 'a' }],
            }),
          ],
        },
        inventory: {
          items: [
            {
              depth: 1,
              id: 0,
              isSymlink: false,
              kind: 'file',
              parentId: null,
              path: 'a/1.ts',
              preorderEnd: 0,
              preorderStart: 0,
              realPath: '/workspace/a/1.ts',
              treeOrigin: 'a',
            },
            {
              depth: 1,
              id: 1,
              isSymlink: false,
              kind: 'file',
              parentId: null,
              path: 'b/1.ts',
              preorderEnd: 1,
              preorderStart: 1,
              realPath: '/workspace/b/1.ts',
              treeOrigin: 'b',
            },
          ],
          pathToId: new Map([
            ['a/1.ts', 0],
            ['b/1.ts', 1],
          ]),
          realPathToId: new Map([
            ['/workspace/a/1.ts', 0],
            ['/workspace/b/1.ts', 1],
          ]),
        },
      },
    };

    const interTreeCycles: readonly TAcyclicityOutcome[] = [
      createOutcome.acyclicity('acyclicity/inter-tree-cycle', {
        cycle: [
          ['a/1.ts', 'b/1.ts'],
          ['b/1.ts', 'a/1.ts'],
        ],
        element: 'a/1.ts',
      }),
    ];

    expect(checkTreeAuthorizations(model, interTreeCycles)).toEqual([]);
  });

  it('returns empty array when tree authorizations are acyclic', () => {
    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [
            createTreeDeclaration({
              originPath: 'a',
              treeDependencyPairs: [{ from: 'a', to: 'b' }],
            }),
            createTreeDeclaration({
              originPath: 'b',
            }),
          ],
        },
      },
    };

    expect(checkTreeAuthorizations(model, [])).toEqual([]);
  });

  it('returns empty array when there are fewer than 2 trees', () => {
    const base = verificationModel();
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [createTreeDeclaration({ originPath: 'a' })],
        },
      },
    };

    expect(checkTreeAuthorizations(model, [])).toEqual([]);
  });

  it('does not suppress unexercised b <-> c in SCC {a, b, c} when only a <-> b is exercised in code', () => {
    const base = verificationModel();
    const items = [
      {
        depth: 1,
        id: 0,
        isSymlink: false,
        kind: 'file' as const,
        parentId: null,
        path: 'a/1.ts',
        preorderEnd: 0,
        preorderStart: 0,
        realPath: '/workspace/a/1.ts',
        treeOrigin: 'a',
      },
      {
        depth: 1,
        id: 1,
        isSymlink: false,
        kind: 'file' as const,
        parentId: null,
        path: 'b/1.ts',
        preorderEnd: 1,
        preorderStart: 1,
        realPath: '/workspace/b/1.ts',
        treeOrigin: 'b',
      },
      {
        depth: 1,
        id: 2,
        isSymlink: false,
        kind: 'file' as const,
        parentId: null,
        path: 'c/1.ts',
        preorderEnd: 2,
        preorderStart: 2,
        realPath: '/workspace/c/1.ts',
        treeOrigin: 'c',
      },
      {
        depth: 1,
        id: 3,
        isSymlink: false,
        kind: 'file' as const,
        parentId: null,
        path: 'c/foreign.ts',
        preorderEnd: 3,
        preorderStart: 3,
        realPath: '/workspace/c/foreign.ts',
        treeOrigin: 'c',
      },
      {
        depth: 1,
        id: 4,
        isSymlink: false,
        kind: 'file' as const,
        parentId: null,
        path: 'c/unclassified.ts',
        preorderEnd: 4,
        preorderStart: 4,
        realPath: '/workspace/c/unclassified.ts',
        treeOrigin: 'c',
      },
      {
        depth: 0,
        id: 5,
        isSymlink: false,
        kind: 'directory' as const,
        parentId: null,
        path: 'c/dir',
        preorderEnd: 5,
        preorderStart: 5,
        realPath: '/workspace/c/dir',
        treeOrigin: 'c',
      },
      {
        depth: 0,
        id: 6,
        isSymlink: false,
        kind: 'file' as const,
        parentId: null,
        path: 'ext-file.ts',
        preorderEnd: 6,
        preorderStart: 6,
        realPath: '/workspace/ext-file.ts',
        treeOrigin: null,
      },
    ];
    const makeClassification = (
      itemId: number,
      path: string,
      nodeKind: 'foreign-node' | null,
      entryKind: 'directory' | 'file' = 'file'
    ) => ({
      domainKind: null,
      entryKind,
      fragmentInternalRank: null,
      imposedRoleName: null,
      itemId,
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
      role: { kind: 'absent' as const, roleName: null },
    });
    const classifications = [
      makeClassification(3, 'c/foreign.ts', 'foreign-node'),
      makeClassification(4, 'c/unclassified.ts', null),
      makeClassification(5, 'c/dir', null, 'directory'),
    ];
    const model: TVerificationModel = {
      ...base,
      basis: {
        ...base.basis,
        declarations: {
          ...base.basis.declarations,
          trees: [
            createTreeDeclaration({
              originPath: 'a',
              treeDependencyPairs: [{ from: 'a', to: 'b' }],
            }),
            createTreeDeclaration({
              originPath: 'b',
              treeDependencyPairs: [
                { from: 'b', to: 'a' },
                { from: 'b', to: 'c' },
              ],
            }),
            createTreeDeclaration({
              originPath: 'c',
              treeDependencyPairs: [{ from: 'c', to: 'b' }],
            }),
          ],
        },
        inventory: {
          items,
          pathToId: new Map(items.map((item) => [item.path, item.id])),
          realPathToId: new Map(items.map((item) => [item.realPath, item.id])),
        },
      },
      graph: {
        ...base.graph,
        edgeMetadata: [
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'b/1.ts',
            importIndex: 0,
            isTypeOnly: false,
            position: { column: 1, line: 1 },
            sourcePath: 'a/1.ts',
            specifier: '../b/1.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'a/1.ts',
            importIndex: 0,
            isTypeOnly: false,
            position: { column: 1, line: 1 },
            sourcePath: 'b/1.ts',
            specifier: '../a/1.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'c/foreign.ts',
            importIndex: 0,
            isTypeOnly: false,
            position: { column: 1, line: 1 },
            sourcePath: 'b/1.ts',
            specifier: '../c/foreign.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'c/unclassified.ts',
            importIndex: 1,
            isTypeOnly: false,
            position: { column: 1, line: 2 },
            sourcePath: 'b/1.ts',
            specifier: '../c/unclassified.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'c/dir',
            importIndex: 2,
            isTypeOnly: false,
            position: { column: 1, line: 3 },
            sourcePath: 'b/1.ts',
            specifier: '../c/dir.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'ext-file.ts',
            importIndex: 3,
            isTypeOnly: false,
            position: { column: 1, line: 4 },
            sourcePath: 'b/1.ts',
            specifier: '../ext-file.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'b/1.ts',
            importIndex: 0,
            isTypeOnly: false,
            position: { column: 1, line: 1 },
            sourcePath: 'c/foreign.ts',
            specifier: '../b/1.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'b/1.ts',
            importIndex: 0,
            isTypeOnly: false,
            position: { column: 1, line: 1 },
            sourcePath: 'c/unclassified.ts',
            specifier: '../b/1.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'b/1.ts',
            importIndex: 0,
            isTypeOnly: false,
            position: { column: 1, line: 1 },
            sourcePath: 'c/dir',
            specifier: '../b/1.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'b/1.ts',
            importIndex: 0,
            isTypeOnly: false,
            position: { column: 1, line: 1 },
            sourcePath: 'ext-file.ts',
            specifier: '../b/1.js',
            syntaxKind: 'side-effect-import',
          },
        ],
      },
      taxonomy: {
        byItemId: new Map(classifications.map((c) => [c.itemId, c])),
        byPath: new Map(classifications.map((c) => [c.path, c])),
        classifications,
      },
    };

    const outcomes = checkTreeAuthorizations(model, []);
    expect(outcomes).toEqual([
      expect.objectContaining({
        constraint: 'unverified/cyclic-tree-authorization',
        element: 'a',
      }),
    ]);

    const fullyExercisedModel: TVerificationModel = {
      ...model,
      crossings: [
        {
          chain: ['b/1.ts', 'ext.ts', 'c/1.ts'],
          destinationPath: 'c/1.ts',
          importIndex: 1,
          position: { column: 1, line: 2 },
          sourcePath: 'b/1.ts',
          specifier: '../ext.js',
        },
        {
          chain: ['c/1.ts', 'ext2.ts', 'b/1.ts'],
          destinationPath: 'b/1.ts',
          importIndex: 0,
          position: { column: 1, line: 1 },
          sourcePath: 'c/1.ts',
          specifier: '../ext2.js',
        },
      ],
    };
    expect(checkTreeAuthorizations(fullyExercisedModel, [])).toEqual([]);

    const crossingsOnlyModel: TVerificationModel = {
      ...fullyExercisedModel,
      crossings: [
        {
          chain: ['a/1.ts', 'ext.ts', 'b/1.ts'],
          destinationPath: 'b/1.ts',
          importIndex: 0,
          position: { column: 1, line: 1 },
          sourcePath: 'a/1.ts',
          specifier: '../ext.js',
        },
        {
          chain: ['b/1.ts', 'ext2.ts', 'a/1.ts'],
          destinationPath: 'a/1.ts',
          importIndex: 0,
          position: { column: 1, line: 1 },
          sourcePath: 'b/1.ts',
          specifier: '../ext2.js',
        },
        ...fullyExercisedModel.crossings,
      ],
      graph: base.graph,
    };
    expect(checkTreeAuthorizations(crossingsOnlyModel, [])).toEqual([]);
  });
});
