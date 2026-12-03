import { describe, expect, it } from 'vitest';

import type {
  TItemClassification,
  TLanguageKind,
  TModuleExport,
  TModuleImport,
  TModuleRecord,
  TVerificationModel,
} from '../../_conformity@shared/_types/verification-model.type.js';

import { verificationModel } from '../_norms@shared/_mocks/verification-model.mock.js';
import { verifyReExportProhibition } from './re-export-prohibition.norm.js';
import { compareSymbolOutcomes } from './re-export-prohibition.util.js';

const createItem = (
  overrides: Partial<TItemClassification> &
    Pick<TItemClassification, 'entryKind' | 'itemId' | 'path'>
): TItemClassification => ({
  domainKind: null,
  fragmentInternalRank: null,
  imposedRoleName: null,
  nodeKind: null,
  relationalQualifications: {
    isParentCategory: false,
    isPathFragment: false,
    isPrivateCategory: false,
    isSubFragment: false,
    isSubLayer: false,
    parentFragmentPath: null,
  },
  role: { kind: 'explicit', roleName: 'util' },
  ...overrides,
});

const createRecord = (
  exports: readonly TModuleExport[] = [],
  imports: readonly TModuleImport[] = [],
  language: TLanguageKind = 'script'
): TModuleRecord => ({
  exports,
  imports,
  language,
  symbols: [],
  unsupportedSyntaxes: [],
});

const buildModel = (
  items: readonly {
    readonly classification: TItemClassification;
    readonly record?: TModuleRecord;
  }[]
): TVerificationModel => {
  const base = verificationModel();
  const classifications = items.map((item) => item.classification);
  const byPath = new Map(classifications.map((item) => [item.path, item]));
  const byItemId = new Map(classifications.map((item) => [item.itemId, item]));
  const records = new Map<string, TModuleRecord>();

  for (const item of items) {
    if (item.record !== undefined) {
      records.set(item.classification.path, item.record);
    }
  }

  return {
    ...base,
    modules: {
      ...base.modules,
      records,
    },
    taxonomy: {
      byItemId,
      byPath,
      classifications,
    },
  };
};

describe('verifyReExportProhibition', () => {
  it('returns empty array when codebase has no re-exports', () => {
    const model = buildModel([
      {
        classification: createItem({
          entryKind: 'file',
          itemId: 1,
          path: 'src/_utils/first.util.ts',
        }),
        record: createRecord([
          {
            exportedName: 'first',
            isTypeOnly: false,
            origin: { symbolName: 'first', type: 'local-symbol' },
            position: { column: 1, line: 1 },
          },
        ]),
      },
    ]);

    expect(verifyReExportProhibition(model)).toEqual([]);
  });

  describe('syntax table scenarios', () => {
    it('detects export { value } from specifier', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'value',
                isTypeOnly: false,
                origin: {
                  importedName: 'value',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([
        {
          constraint: 'symbol/re-export-prohibition',
          element: 'src/_utils/first.util.ts',
          family: 'symbol',
          message: "'src/_utils/first.util.ts' re-exports an imported Symbol",
          normativeReference: 'FAF §5',
          position: { column: 1, line: 1 },
        },
      ]);
    });

    it('detects export { value as renamed } from specifier', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'renamed',
                isTypeOnly: false,
                origin: {
                  importedName: 'value',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects export { default } from specifier', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'default',
                isTypeOnly: false,
                origin: {
                  importedName: 'default',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects export * from specifier', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: '*',
                isTypeOnly: false,
                origin: { specifier: './dep.js', type: 'export-all' },
                position: { column: 1, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-all-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects export * as source from specifier', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'source',
                isTypeOnly: false,
                origin: { specifier: './dep.js', type: 'namespace' },
                position: { column: 1, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-all-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects export type { Value } from specifier', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'Value',
                isTypeOnly: true,
                origin: {
                  importedName: 'Value',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 15, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: true,
                kind: 'export-type-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects export type * from specifier', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: '*',
                isTypeOnly: true,
                origin: { specifier: './dep.js', type: 'export-all' },
                position: { column: 1, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: true,
                kind: 'export-type-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects import { value } and export { value }', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'value',
                isTypeOnly: false,
                origin: {
                  importedName: 'value',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 2 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'named-import',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([
        {
          constraint: 'symbol/re-export-prohibition',
          element: 'src/_utils/first.util.ts',
          family: 'symbol',
          message: "'src/_utils/first.util.ts' re-exports an imported Symbol",
          normativeReference: 'FAF §5',
          position: { column: 1, line: 2 },
        },
      ]);
    });

    it('detects import { value as local } and export { local as value }', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'value',
                isTypeOnly: false,
                origin: {
                  importedName: 'value',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 2 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'named-import',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects import value and export default value', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'default',
                isTypeOnly: false,
                origin: {
                  importedName: 'default',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 1, line: 2 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'default-import',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects import * as source and export { source }', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'source',
                isTypeOnly: false,
                origin: { specifier: './dep.js', type: 'namespace' },
                position: { column: 10, line: 2 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'namespace-import',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('detects import type { Value } and export type { Value }', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/first.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'Value',
                isTypeOnly: true,
                origin: {
                  importedName: 'Value',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 15, line: 2 },
              },
            ],
            [
              {
                isTypeOnly: true,
                kind: 'type-only-import',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });
  });

  describe('local export provenance that is not a re-export', () => {
    it('allows a local function that consumes an imported dependency', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/execute.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'execute',
                isTypeOnly: false,
                origin: { symbolName: 'execute', type: 'local-symbol' },
                position: { column: 8, line: 2 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'named-import',
                position: { column: 1, line: 1 },
                specifier: './source.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });

    it('allows a separate local export declaration', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/local.util.ts',
          }),
          record: createRecord([
            {
              exportedName: 'value',
              isTypeOnly: false,
              origin: { symbolName: 'value', type: 'local-symbol' },
              position: { column: 27, line: 1 },
            },
          ]),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });

    it('allows a declaration initialized with an imported binding', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/derived.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'y',
                isTypeOnly: false,
                origin: { symbolName: 'y', type: 'local-symbol' },
                position: { column: 14, line: 2 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'named-import',
                position: { column: 1, line: 1 },
                specifier: './source.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });
  });

  describe('single outcome per export instruction with multiple names', () => {
    it('produces one outcome for direct export with multiple names', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/multi.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'a',
                isTypeOnly: false,
                origin: {
                  importedName: 'a',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
              {
                exportedName: 'b',
                isTypeOnly: false,
                origin: {
                  importedName: 'b',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 13, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      const outcomes = verifyReExportProhibition(model);
      expect(outcomes).toHaveLength(1);
      expect(outcomes[0]?.position).toEqual({ column: 1, line: 1 });
    });

    it('produces one outcome for local export statement with multiple names', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/multi.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'a',
                isTypeOnly: false,
                origin: {
                  importedName: 'a',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 2 },
              },
              {
                exportedName: 'b',
                isTypeOnly: false,
                origin: {
                  importedName: 'b',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 13, line: 2 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'named-import',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      const outcomes = verifyReExportProhibition(model);
      expect(outcomes).toHaveLength(1);
      expect(outcomes[0]?.position).toEqual({ column: 1, line: 2 });
    });
  });

  describe('scope of application across node types', () => {
    it('applies to Sub-Graph Nodes', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            nodeKind: 'sub-graph-node',
            path: 'src/_utils/button.spec.ts',
            role: { kind: 'explicit', roleName: 'spec' },
          }),
          record: createRecord(
            [
              {
                exportedName: 'a',
                isTypeOnly: false,
                origin: {
                  importedName: 'a',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toHaveLength(1);
    });

    it('does not apply to Root Nodes with absent role', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            nodeKind: 'root-node',
            path: 'src/main.ts',
            role: { kind: 'absent', roleName: null },
          }),
          record: createRecord(
            [
              {
                exportedName: 'a',
                isTypeOnly: false,
                origin: {
                  importedName: 'a',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });

    it('does not apply to Access Nodes with absent role', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            nodeKind: 'access-node',
            path: 'src/_utils/widget/index.ts',
            role: { kind: 'absent', roleName: null },
          }),
          record: createRecord(
            [
              {
                exportedName: 'widget',
                isTypeOnly: false,
                origin: {
                  importedName: 'widget',
                  specifier: './widget.util.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './widget.util.js',
              },
            ]
          ),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });

    it('does not apply to Foreign Nodes with absent role', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            nodeKind: 'foreign-node',
            path: 'src/README.md',
            role: { kind: 'absent', roleName: null },
          }),
          record: createRecord([], [], 'binary'),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });

    it('does not apply to Assets even with explicit or implicit roles', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_styles/theme.css',
            role: { kind: 'implicit', roleName: 'style' },
          }),
          record: createRecord([], [], 'style'),
        },
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 2,
            path: 'src/_components/button/button.module.css',
            role: { kind: 'explicit', roleName: 'module' },
          }),
          record: createRecord([], [], 'style'),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });

    it('skips items when module record is missing from collection', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/unrecorded.util.ts',
          }),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });

    it('skips directory items in classification', () => {
      const model = buildModel([
        {
          classification: createItem({
            domainKind: 'category',
            entryKind: 'directory',
            itemId: 1,
            path: 'src/_utils',
            role: { kind: 'absent', roleName: null },
          }),
        },
      ]);

      expect(verifyReExportProhibition(model)).toEqual([]);
    });
  });

  describe('determinism and immutability', () => {
    it('produces identical deterministic order under classification permutation', () => {
      const firstItem = {
        classification: createItem({
          entryKind: 'file',
          itemId: 1,
          path: 'src/_utils/a.util.ts',
        }),
        record: createRecord(
          [
            {
              exportedName: 'first',
              isTypeOnly: false,
              origin: {
                importedName: 'first',
                specifier: './dep.js',
                type: 'imported-binding',
              },
              position: { column: 10, line: 1 },
            },
          ],
          [
            {
              isTypeOnly: false,
              kind: 'export-named-from',
              position: { column: 1, line: 1 },
              specifier: './dep.js',
            },
          ]
        ),
      };

      const secondItem = {
        classification: createItem({
          entryKind: 'file',
          itemId: 2,
          path: 'src/_utils/b.util.ts',
        }),
        record: createRecord(
          [
            {
              exportedName: 'second',
              isTypeOnly: false,
              origin: {
                importedName: 'second',
                specifier: './dep.js',
                type: 'imported-binding',
              },
              position: { column: 10, line: 2 },
            },
          ],
          [
            {
              isTypeOnly: false,
              kind: 'export-named-from',
              position: { column: 1, line: 2 },
              specifier: './dep.js',
            },
          ]
        ),
      };

      const forwardModel = buildModel([firstItem, secondItem]);
      const backwardModel = buildModel([secondItem, firstItem]);

      const forwardOutcomes = verifyReExportProhibition(forwardModel);
      const backwardOutcomes = verifyReExportProhibition(backwardModel);

      expect(forwardOutcomes).toEqual(backwardOutcomes);
      expect(forwardOutcomes).toHaveLength(2);
      expect(forwardOutcomes[0]?.element).toBe('src/_utils/a.util.ts');
      expect(forwardOutcomes[1]?.element).toBe('src/_utils/b.util.ts');
    });

    it('does not mutate input model', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/a.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'val',
                isTypeOnly: false,
                origin: {
                  importedName: 'val',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
            ]
          ),
        },
      ]);

      const snapshot = JSON.stringify(model, (_key, value: unknown) =>
        value instanceof Map ? [...value] : value
      );

      verifyReExportProhibition(model);

      const afterSnapshot = JSON.stringify(model, (_key, value: unknown) =>
        value instanceof Map ? [...value] : value
      );

      expect(afterSnapshot).toBe(snapshot);
    });

    it('deduplicates re-export positions on the same line, handles unmatched direct re-export specifiers, and sorts outcomes by line within the same file', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/multi-line.util.ts',
          }),
          record: createRecord(
            [
              {
                exportedName: 'later',
                isTypeOnly: false,
                origin: {
                  importedName: 'later',
                  specifier: './c.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 10 },
              },
              {
                exportedName: 'firstA',
                isTypeOnly: false,
                origin: {
                  importedName: 'firstA',
                  specifier: './a.js',
                  type: 'imported-binding',
                },
                position: { column: 3, line: 6 },
              },
              {
                exportedName: 'firstB',
                isTypeOnly: false,
                origin: {
                  importedName: 'firstB',
                  specifier: './a.js',
                  type: 'imported-binding',
                },
                position: { column: 3, line: 7 },
              },
              {
                exportedName: 'second',
                isTypeOnly: false,
                origin: {
                  importedName: 'second',
                  specifier: './b.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 2 },
              },
              {
                exportedName: 'third',
                isTypeOnly: false,
                origin: {
                  importedName: 'third',
                  specifier: './b.js',
                  type: 'imported-binding',
                },
                position: { column: 20, line: 2 },
              },
              {
                exportedName: 'afterDirect',
                isTypeOnly: false,
                origin: {
                  importedName: 'afterDirect',
                  specifier: './a.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 8 },
              },
              {
                exportedName: 'beforeLaterDirect',
                isTypeOnly: false,
                origin: {
                  importedName: 'beforeLaterDirect',
                  specifier: './d.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 11 },
              },
            ],
            [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './unused.js',
              },
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 5 },
                specifier: './a.js',
              },
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 8 },
                specifier: './a.js',
              },
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 12 },
                specifier: './d.js',
              },
            ]
          ),
        },
      ]);

      const outcomes = verifyReExportProhibition(model);
      expect(outcomes.map((outcome) => outcome.position)).toEqual([
        { column: 1, line: 2 },
        { column: 1, line: 5 },
        { column: 1, line: 8 },
        { column: 1, line: 10 },
        { column: 1, line: 11 },
      ]);

      const baseSymbolOutcome = {
        constraint: 'symbol/re-export-prohibition' as const,
        element: 'src/_utils/a.util.ts',
        family: 'symbol' as const,
        message: 'msg-a',
        normativeReference: 'FAF §5',
      };
      expect(
        compareSymbolOutcomes(baseSymbolOutcome, {
          ...baseSymbolOutcome,
          element: 'src/_utils/b.util.ts',
        })
      ).toBeLessThan(0);
      expect(
        compareSymbolOutcomes(baseSymbolOutcome, {
          ...baseSymbolOutcome,
          position: { column: 1, line: 1 },
        })
      ).toBeLessThan(0);
      expect(
        compareSymbolOutcomes(
          { ...baseSymbolOutcome, position: { column: 1, line: 1 } },
          baseSymbolOutcome
        )
      ).toBeGreaterThan(0);
      expect(
        compareSymbolOutcomes(baseSymbolOutcome, {
          ...baseSymbolOutcome,
          message: 'msg-b',
        })
      ).toBeLessThan(0);
    });

    it('reports subsequent direct and indirect re-exports from the same specifier without swallowing across statement boundaries', () => {
      const model = buildModel([
        {
          classification: createItem({
            entryKind: 'file',
            itemId: 1,
            path: 'src/_utils/same-specifier.util.ts',
          }),
          record: {
            exports: [
              {
                exportedName: 'a',
                isTypeOnly: false,
                origin: {
                  importedName: 'a',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 1 },
              },
              {
                exportedName: 'b',
                isTypeOnly: false,
                origin: {
                  importedName: 'b',
                  specifier: './dep.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 3 },
              },
              {
                exportedName: '*',
                isTypeOnly: false,
                origin: { specifier: './star.js', type: 'export-all' },
                position: { column: 1, line: 4 },
              },
              {
                exportedName: 'ns',
                isTypeOnly: false,
                origin: { specifier: './star.js', type: 'namespace' },
                position: { column: 10, line: 5 },
              },
              {
                exportedName: 'TypeOnly',
                isTypeOnly: true,
                origin: {
                  importedName: 'TypeOnly',
                  specifier: './typed.js',
                  type: 'imported-binding',
                },
                position: { column: 15, line: 6 },
              },
              {
                exportedName: 'runtimeVal',
                isTypeOnly: false,
                origin: {
                  importedName: 'runtimeVal',
                  specifier: './typed.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 7 },
              },
              {
                exportedName: 'localValue',
                isTypeOnly: false,
                origin: { symbolName: 'localValue', type: 'local-symbol' },
                position: { column: 14, line: 9 },
              },
              {
                exportedName: 'c',
                isTypeOnly: false,
                origin: {
                  importedName: 'c',
                  specifier: './after-local.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 8 },
              },
              {
                exportedName: 'd',
                isTypeOnly: false,
                origin: {
                  importedName: 'd',
                  specifier: './after-local.js',
                  type: 'imported-binding',
                },
                position: { column: 10, line: 10 },
              },
            ],
            imports: [
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 1 },
                specifier: './dep.js',
              },
              {
                isTypeOnly: false,
                kind: 'named-import',
                position: { column: 1, line: 2 },
                specifier: './dep.js',
              },
              {
                isTypeOnly: false,
                kind: 'export-all-from',
                position: { column: 1, line: 4 },
                specifier: './star.js',
              },
              {
                isTypeOnly: true,
                kind: 'export-type-from',
                position: { column: 1, line: 6 },
                specifier: './typed.js',
              },
              {
                isTypeOnly: false,
                kind: 'export-named-from',
                position: { column: 1, line: 8 },
                specifier: './after-local.js',
              },
            ],
            language: 'script',
            symbols: [
              {
                name: 'localValue',
                position: { column: 7, line: 9 },
                space: 'value',
              },
            ],
            unsupportedSyntaxes: [],
          },
        },
      ]);

      const outcomes = verifyReExportProhibition(model);
      expect(outcomes.map((outcome) => outcome.position)).toEqual([
        { column: 1, line: 1 },
        { column: 1, line: 3 },
        { column: 1, line: 4 },
        { column: 1, line: 5 },
        { column: 1, line: 6 },
        { column: 1, line: 7 },
        { column: 1, line: 8 },
        { column: 1, line: 10 },
      ]);
    });
  });
});
