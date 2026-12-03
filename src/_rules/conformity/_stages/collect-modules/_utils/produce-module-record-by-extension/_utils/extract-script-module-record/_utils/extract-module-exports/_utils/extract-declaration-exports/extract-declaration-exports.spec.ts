import { parseSync } from 'oxc-parser';
import { describe, expect, it } from 'vitest';

import type { TModuleExport } from '../../../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { assertInvariant } from '../../../../../../../../../../_conformity@shared/_utils/assert-invariant/index.js';
import { createSourceLocator } from '../../../../_extract-script-module-record@shared/_utils/create-source-locator/index.js';
import { extractDeclarationExports } from './extract-declaration-exports.util.js';

const parseAndExtractExports = (code: string): TModuleExport[] => {
  const result = parseSync('test.ts', code, {
    lang: 'ts',
    sourceType: 'module',
  });
  const statement = result.program.body[0];
  assertInvariant(
    statement?.type === 'ExportNamedDeclaration',
    'Expected export'
  );
  assertInvariant(statement.declaration !== null, 'Expected declaration');
  const locator = createSourceLocator(code);
  const exports: TModuleExport[] = [];
  const seenExportNames = new Set<string>();
  extractDeclarationExports(
    statement.declaration,
    locator,
    exports,
    seenExportNames
  );
  return exports;
};

describe('extractDeclarationExports', () => {
  it('extracts exported variable declarations', () => {
    const exports = parseAndExtractExports('export const x = 1, y = 2;');
    expect(exports).toHaveLength(2);
    expect(exports[0]?.exportedName).toBe('x');
    expect(exports[1]?.exportedName).toBe('y');
  });

  it('extracts exported function declaration', () => {
    const exports = parseAndExtractExports('export function myFn() {}');
    expect(exports).toEqual([
      {
        exportedName: 'myFn',
        isTypeOnly: false,
        origin: { symbolName: 'myFn', type: 'local-symbol' },
        position: { column: 8, line: 1 },
      },
    ]);
  });

  it('skips duplicate function overload exports', () => {
    const code = 'export function myFn(): void; export function myFn() {}';
    const result = parseSync('test.ts', code, {
      lang: 'ts',
      sourceType: 'module',
    });
    const locator = createSourceLocator(code);
    const exports: TModuleExport[] = [];
    const seenExportNames = new Set<string>();

    for (const statement of result.program.body) {
      if (
        statement.type === 'ExportNamedDeclaration' &&
        statement.declaration !== null
      ) {
        extractDeclarationExports(
          statement.declaration,
          locator,
          exports,
          seenExportNames
        );
      }
    }

    expect(exports).toHaveLength(1);
  });

  it('extracts exported class declaration', () => {
    const exports = parseAndExtractExports('export class MyClass {}');
    expect(exports).toEqual([
      {
        exportedName: 'MyClass',
        isTypeOnly: false,
        origin: { symbolName: 'MyClass', type: 'local-symbol' },
        position: { column: 8, line: 1 },
      },
    ]);
  });

  it('extracts exported enum declaration', () => {
    const exports = parseAndExtractExports('export enum Color { Red }');
    expect(exports).toEqual([
      {
        exportedName: 'Color',
        isTypeOnly: false,
        origin: { symbolName: 'Color', type: 'local-symbol' },
        position: { column: 8, line: 1 },
      },
    ]);
  });

  it('extracts exported interface declaration with type flag', () => {
    const exports = parseAndExtractExports('export interface User {}');
    expect(exports).toEqual([
      {
        exportedName: 'User',
        isTypeOnly: true,
        origin: { symbolName: 'User', type: 'local-symbol' },
        position: { column: 18, line: 1 },
      },
    ]);
  });

  it('extracts exported type alias declaration with type flag', () => {
    const exports = parseAndExtractExports('export type ID = string;');
    expect(exports).toEqual([
      {
        exportedName: 'ID',
        isTypeOnly: true,
        origin: { symbolName: 'ID', type: 'local-symbol' },
        position: { column: 13, line: 1 },
      },
    ]);
  });

  it('extracts exported namespace declaration with value and type space discrimination', () => {
    const emptyExports = parseAndExtractExports('export namespace N {}');
    expect(emptyExports).toEqual([
      {
        exportedName: 'N',
        isTypeOnly: true,
        origin: { symbolName: 'N', type: 'local-symbol' },
        position: { column: 18, line: 1 },
      },
    ]);

    const valueExports = parseAndExtractExports(
      'export namespace N { export const x = 1; }'
    );
    expect(valueExports[0]?.isTypeOnly).toBe(false);

    const declareFunctionExports = parseAndExtractExports(
      'export namespace N { export declare function f(): void; }'
    );
    expect(declareFunctionExports[0]?.isTypeOnly).toBe(false);

    const qualifiedExports = parseAndExtractExports(
      'export namespace A.B { export const x = 1; }'
    );
    expect(qualifiedExports).toEqual([
      {
        exportedName: 'A',
        isTypeOnly: false,
        origin: { symbolName: 'A', type: 'local-symbol' },
        position: { column: 18, line: 1 },
      },
    ]);

    const moduleExports = parseAndExtractExports(
      'export module Foo { export const x = 1; }'
    );
    expect(moduleExports).toEqual([
      {
        exportedName: 'Foo',
        isTypeOnly: false,
        origin: { symbolName: 'Foo', type: 'local-symbol' },
        position: { column: 15, line: 1 },
      },
    ]);

    const nestedValueExports = parseAndExtractExports(
      'export namespace Outer { namespace Inner { const y = 1; } }'
    );
    expect(nestedValueExports[0]?.isTypeOnly).toBe(false);

    const nestedTypeExports = parseAndExtractExports(
      'export namespace Outer { namespace Inner { type T = string; } }'
    );
    expect(nestedTypeExports[0]?.isTypeOnly).toBe(true);
  });

  it('preserves both type and function exports under declaration merging regardless of order', () => {
    for (const code of [
      'export type Foo = string; export function Foo() {}',
      'export function Foo() {} export type Foo = string;',
    ]) {
      const result = parseSync('test.ts', code, {
        lang: 'ts',
        sourceType: 'module',
      });
      const locator = createSourceLocator(code);
      const exports: TModuleExport[] = [];
      const seenExportNames = new Set<string>();
      for (const statement of result.program.body) {
        if (
          statement.type === 'ExportNamedDeclaration' &&
          statement.declaration !== null
        ) {
          extractDeclarationExports(
            statement.declaration,
            locator,
            exports,
            seenExportNames
          );
        }
      }
      expect(exports).toHaveLength(2);
      expect(exports.some((item) => item.isTypeOnly)).toBe(true);
      expect(exports.some((item) => !item.isTypeOnly)).toBe(true);
    }
  });

  it('extracts export import = require as imported-binding re-export', () => {
    const valueExports = parseAndExtractExports(
      "export import a = require('./mod');"
    );
    expect(valueExports).toEqual([
      {
        exportedName: 'a',
        isTypeOnly: false,
        origin: {
          importedName: '=',
          specifier: './mod',
          type: 'imported-binding',
        },
        position: { column: 8, line: 1 },
      },
    ]);

    const typeExports = parseAndExtractExports(
      "export import type a = require('./mod');"
    );
    expect(typeExports[0]?.isTypeOnly).toBe(true);
    expect(typeExports[0]?.origin).toEqual({
      importedName: '=',
      specifier: './mod',
      type: 'imported-binding',
    });

    expect(parseAndExtractExports('export import a = Ns.Val;')).toEqual([]);
  });

  it('extracts array, object, assignment, and rest pattern variable exports and skips ambient modules', () => {
    const patternExports = parseAndExtractExports(
      'export const [first = 1, , ...rest] = source, { nested: renamed, ...others } = obj;'
    );
    expect(patternExports.map((item) => item.exportedName)).toEqual([
      'first',
      'rest',
      'renamed',
      'others',
    ]);

    const ambientExports = parseAndExtractExports(
      'export declare module "pkg" {}'
    );
    expect(ambientExports).toEqual([]);
  });
});
