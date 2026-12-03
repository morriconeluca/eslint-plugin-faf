import { parseSync } from 'oxc-parser';
import { describe, expect, it } from 'vitest';

import type { TRootSymbol } from '../../../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { assertInvariant } from '../../../../../../../../../../_conformity@shared/_utils/assert-invariant/index.js';
import { createSourceLocator } from '../../../../_extract-script-module-record@shared/_utils/create-source-locator/index.js';
import { extractDefaultDeclaration } from './extract-default-declaration.util.js';

const parseAndExtractDefault = (
  code: string,
  initialSymbols: TRootSymbol[] = [],
  importedNames: readonly string[] = []
): TRootSymbol[] => {
  const result = parseSync('test.ts', code, {
    lang: 'ts',
    sourceType: 'module',
  });
  const statement = result.program.body[0];
  assertInvariant(
    statement?.type === 'ExportDefaultDeclaration',
    'Expected ExportDefaultDeclaration'
  );
  const locator = createSourceLocator(code);
  const symbols = [...initialSymbols];
  const seenFunctions = new Set<string>();
  extractDefaultDeclaration(
    statement,
    locator,
    symbols,
    seenFunctions,
    new Set(importedNames)
  );
  return symbols;
};

describe('extractDefaultDeclaration', () => {
  it('extracts named class default export', () => {
    const symbols = parseAndExtractDefault('export default class MyClass {}');
    expect(symbols).toEqual([
      { name: 'MyClass', position: { column: 1, line: 1 }, space: 'value' },
    ]);
  });

  it('extracts anonymous class default export', () => {
    const symbols = parseAndExtractDefault('export default class {}');
    expect(symbols).toEqual([
      { name: 'default', position: { column: 1, line: 1 }, space: 'value' },
    ]);
  });

  it('extracts named function default export', () => {
    const result = parseSync('test.ts', 'export default function myFunc() {}', {
      lang: 'ts',
      sourceType: 'module',
    });
    const statement = result.program.body[0];
    assertInvariant(
      statement?.type === 'ExportDefaultDeclaration',
      'Expected ExportDefaultDeclaration'
    );
    const locator = createSourceLocator('export default function myFunc() {}');
    const symbols: TRootSymbol[] = [];
    const seenFunctions = new Set<string>();
    extractDefaultDeclaration(
      statement,
      locator,
      symbols,
      seenFunctions,
      new Set()
    );

    expect(symbols).toEqual([
      { name: 'myFunc', position: { column: 25, line: 1 }, space: 'value' },
    ]);
    expect(seenFunctions.has('myFunc')).toBe(true);
  });

  it('extracts anonymous function default export', () => {
    const symbols = parseAndExtractDefault('export default function() {}');
    expect(symbols).toEqual([
      { name: 'default', position: { column: 1, line: 1 }, space: 'value' },
    ]);
  });

  it('skips duplicate seen function implementation', () => {
    const result = parseSync(
      'test.ts',
      'export default function overloaded() {}',
      {
        lang: 'ts',
        sourceType: 'module',
      }
    );
    const statement = result.program.body[0];
    assertInvariant(
      statement?.type === 'ExportDefaultDeclaration',
      'Expected ExportDefaultDeclaration'
    );
    const locator = createSourceLocator(
      'export default function overloaded() {}'
    );
    const symbols: TRootSymbol[] = [];
    const seenFunctions = new Set<string>(['overloaded']);
    extractDefaultDeclaration(
      statement,
      locator,
      symbols,
      seenFunctions,
      new Set()
    );
    expect(symbols).toHaveLength(0);
  });

  it('does not push duplicate symbol when identifier is already in symbols', () => {
    const existing: TRootSymbol[] = [
      { name: 'localFoo', position: { column: 7, line: 1 }, space: 'value' },
    ];
    const symbols = parseAndExtractDefault(
      'export default localFoo;',
      existing
    );
    expect(symbols).toEqual(existing);
  });

  it('does not push duplicate symbol when identifier is in importedNames', () => {
    const symbols = parseAndExtractDefault(
      'export default importedBar;',
      [],
      ['importedBar']
    );
    expect(symbols).toHaveLength(0);
  });

  it('pushes default symbol when identifier is unknown', () => {
    const symbols = parseAndExtractDefault('export default unknownIdent;');
    expect(symbols).toEqual([
      { name: 'default', position: { column: 16, line: 1 }, space: 'value' },
    ]);
  });

  it('pushes default symbol for expressions', () => {
    const symbols = parseAndExtractDefault('export default 42;');
    expect(symbols).toEqual([
      { name: 'default', position: { column: 16, line: 1 }, space: 'value' },
    ]);
  });

  it('handles TSDeclareFunction default overloads and TSInterfaceDeclaration default export', () => {
    const namedOverloadCode =
      'export default function foo(x: string): string;\nexport default function foo(x: unknown): unknown { return x; }';
    const namedResult = parseSync('test.ts', namedOverloadCode, {
      lang: 'ts',
      sourceType: 'module',
    });
    const namedSymbols: TRootSymbol[] = [];
    const namedSeen = new Set<string>();
    const namedLocator = createSourceLocator(namedOverloadCode);
    for (const statement of namedResult.program.body) {
      if (statement.type === 'ExportDefaultDeclaration') {
        extractDefaultDeclaration(
          statement,
          namedLocator,
          namedSymbols,
          namedSeen,
          new Set()
        );
      }
    }
    expect(namedSymbols).toEqual([
      { name: 'foo', position: { column: 25, line: 1 }, space: 'value' },
    ]);

    const anonOverloadCode =
      'export default function (x: string): string;\nexport default function (x: unknown): unknown { return x; }';
    const anonResult = parseSync('test.ts', anonOverloadCode, {
      lang: 'ts',
      sourceType: 'module',
    });
    const anonSymbols: TRootSymbol[] = [];
    const anonSeen = new Set<string>();
    const anonLocator = createSourceLocator(anonOverloadCode);
    for (const statement of anonResult.program.body) {
      if (statement.type === 'ExportDefaultDeclaration') {
        extractDefaultDeclaration(
          statement,
          anonLocator,
          anonSymbols,
          anonSeen,
          new Set()
        );
      }
    }
    expect(anonSymbols).toEqual([
      { name: 'default', position: { column: 1, line: 1 }, space: 'value' },
    ]);

    const ifaceSymbols = parseAndExtractDefault(
      'export default interface Foo {}'
    );
    expect(ifaceSymbols).toEqual([
      { name: 'Foo', position: { column: 26, line: 1 }, space: 'type' },
    ]);
  });
});
