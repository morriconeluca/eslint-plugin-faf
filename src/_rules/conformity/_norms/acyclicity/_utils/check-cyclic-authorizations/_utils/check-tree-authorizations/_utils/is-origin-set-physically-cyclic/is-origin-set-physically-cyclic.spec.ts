import { describe, expect, it } from 'vitest';

import type { TVerificationModel } from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { verificationModel } from '../../../../../../../_norms@shared/_mocks/verification-model.mock.js';
import { isOriginSetPhysicallyCyclic } from './is-origin-set-physically-cyclic.util.js';

describe('isOriginSetPhysicallyCyclic', () => {
  it('returns true only when direct edges and crossings form a single SCC covering all origins while ignoring unmapped or outside trees', () => {
    const base = verificationModel();
    const fileToTree = new Map([
      ['a/1.ts', 'a'],
      ['b/1.ts', 'b'],
      ['c/1.ts', 'c'],
      ['d/1.ts', 'd'],
    ]);

    const partialModel: TVerificationModel = {
      ...base,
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
            sourcePath: 'external.ts',
            specifier: '../b/1.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'external.ts',
            importIndex: 1,
            isTypeOnly: false,
            position: { column: 1, line: 2 },
            sourcePath: 'c/1.ts',
            specifier: '../external.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'd/1.ts',
            importIndex: 2,
            isTypeOnly: false,
            position: { column: 1, line: 3 },
            sourcePath: 'a/1.ts',
            specifier: '../d/1.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'c/1.ts',
            importIndex: 3,
            isTypeOnly: false,
            position: { column: 1, line: 4 },
            sourcePath: 'd/1.ts',
            specifier: '../c/1.js',
            syntaxKind: 'side-effect-import',
          },
          {
            aliasAlternatives: [],
            aliasUsed: null,
            destinationPath: 'b/1.ts',
            importIndex: 4,
            isTypeOnly: false,
            position: { column: 1, line: 5 },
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
        ],
      },
    };

    expect(
      isOriginSetPhysicallyCyclic(['a', 'b', 'c'], partialModel, fileToTree)
    ).toBe(false);

    const fullModel: TVerificationModel = {
      ...partialModel,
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
          chain: ['c/1.ts', 'ext2.ts', 'a/1.ts'],
          destinationPath: 'a/1.ts',
          importIndex: 0,
          position: { column: 1, line: 1 },
          sourcePath: 'c/1.ts',
          specifier: '../ext2.js',
        },
      ],
    };

    expect(
      isOriginSetPhysicallyCyclic(['a', 'b', 'c'], fullModel, fileToTree)
    ).toBe(true);
  });
});
