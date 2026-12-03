import { parseSync } from 'oxc-parser';
import { describe, expect, it } from 'vitest';

import type { TAstNode } from '../../_extract-traversal-entries@shared/_types/traversal-entries.type.js';

import { assertInvariant } from '../../../../../../../../../../_conformity@shared/_utils/assert-invariant/index.js';
import { doesNodeDeclareRequire } from './does-node-declare-require.util.js';

const parseFunctionNode = (code: string): TAstNode => {
  const result = parseSync('test.ts', code, {
    lang: 'ts',
    sourceType: 'module',
  });
  const statement = result.program.body[0];
  assertInvariant(statement !== undefined, 'Expected statement');
  const node =
    statement.type === 'ExpressionStatement' ? statement.expression : statement;
  return { ...node, type: node.type };
};

describe('doesNodeDeclareRequire', () => {
  it('detects require and custom identifiers across program, block, export, import, catch, and destructuring patterns', () => {
    const cases: readonly {
      readonly code: string;
      readonly expected: boolean;
      readonly name?: string;
    }[] = [
      { code: 'const require = 1;', expected: true },
      { code: 'const x = 1;', expected: false },
      { code: 'export const require = 1;', expected: true },
      { code: 'export { x };', expected: false },
      { code: 'const [a = 1, ...require] = arr;', expected: true },
      { code: 'const { prop: require = 1 } = obj;', expected: true },
      { code: 'const { ...require } = obj;', expected: true },
      { code: 'import require from "./mod";', expected: true },
      { code: 'import require = require("./mod");', expected: true },
      { code: 'class require {}', expected: true },
      { code: 'enum require { A }', expected: true },
      { code: 'namespace require {}', expected: false },
      { code: 'namespace require { export type T = 1; }', expected: false },
      { code: 'namespace require { export const x = 1; }', expected: true },
      { code: 'namespace require.Sub { export const x = 1; }', expected: true },
      { code: 'declare global { const require: unknown; }', expected: false },
      { code: 'import type require from "./mod";', expected: false },
      { code: 'import { type T as require } from "./mod";', expected: false },
      {
        code: 'import { type T as module } from "./mod";',
        expected: false,
        name: 'module',
      },
      { code: 'import type require = require("./mod");', expected: false },
      { code: 'type require = string;', expected: false },
      { code: 'interface require {}', expected: false },
      { code: 'const module = 1;', expected: true, name: 'module' },
      { code: 'for (const require of items) {}', expected: false },
    ];

    const forLoopResult = parseSync(
      'test.ts',
      'for (const require of items) {}',
      {
        lang: 'ts',
        sourceType: 'module',
      }
    );
    const forOfStatement = forLoopResult.program.body[0];
    assertInvariant(
      forOfStatement?.type === 'ForOfStatement',
      'Expected for-of'
    );
    expect(
      doesNodeDeclareRequire({ ...forOfStatement, type: forOfStatement.type })
    ).toBe(true);

    const forInResult = parseSync('test.ts', 'for (const require in obj) {}', {
      lang: 'ts',
      sourceType: 'module',
    });
    const forInStatement = forInResult.program.body[0];
    assertInvariant(
      forInStatement?.type === 'ForInStatement',
      'Expected for-in'
    );
    expect(
      doesNodeDeclareRequire({ ...forInStatement, type: forInStatement.type })
    ).toBe(true);

    const forInitResult = parseSync(
      'test.ts',
      'for (let require = 0; require < 1; require += 1) {}',
      {
        lang: 'ts',
        sourceType: 'module',
      }
    );
    const forStatement = forInitResult.program.body[0];
    assertInvariant(forStatement?.type === 'ForStatement', 'Expected for');
    expect(
      doesNodeDeclareRequire({ ...forStatement, type: forStatement.type })
    ).toBe(true);

    for (const testCase of cases) {
      const result = parseSync('test.ts', testCase.code, {
        lang: 'ts',
        sourceType: 'module',
      });
      const node: TAstNode = { ...result.program, type: result.program.type };
      expect(doesNodeDeclareRequire(node, testCase.name)).toBe(
        testCase.expected
      );
    }

    const blockResult = parseSync('test.ts', '{ const require = 1; }', {
      lang: 'ts',
      sourceType: 'module',
    });
    const blockStatement = blockResult.program.body[0];
    assertInvariant(
      blockStatement?.type === 'BlockStatement',
      'Expected block'
    );
    expect(
      doesNodeDeclareRequire({ ...blockStatement, type: blockStatement.type })
    ).toBe(true);

    const catchResult = parseSync('test.ts', 'try {} catch (require) {}', {
      lang: 'ts',
      sourceType: 'module',
    });
    const tryStatement = catchResult.program.body[0];
    assertInvariant(tryStatement?.type === 'TryStatement', 'Expected try');
    assertInvariant(tryStatement.handler !== null, 'Expected catch handler');
    expect(
      doesNodeDeclareRequire({
        ...tryStatement.handler,
        type: tryStatement.handler.type,
      })
    ).toBe(true);

    expect(doesNodeDeclareRequire({ type: 'NumericLiteral', value: 42 })).toBe(
      false
    );
  });

  it.each([
    { code: 'function require() {}', expected: true },
    { code: 'function test(require: unknown) {}', expected: true },
    { code: 'function test() { const require = 1; }', expected: false },
    { code: 'function test(a: number) { const b = 2; }', expected: false },
    {
      code: 'function module() {}',
      expected: true,
      name: 'module',
    },
    {
      code: 'function test(exports: unknown) {}',
      expected: true,
      name: 'exports',
    },
  ])('evaluates function $code as $expected', ({ code, expected, name }) => {
    expect(doesNodeDeclareRequire(parseFunctionNode(code), name)).toBe(
      expected
    );
  });
});
