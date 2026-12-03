import type { Program } from 'oxc-parser';

import type {
  TModuleImport,
  TUnsupportedSyntax,
} from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TSourceLocator } from '../../_extract-script-module-record@shared/_utils/create-source-locator/index.js';
import type { TAstNode } from './_extract-traversal-entries@shared/_types/traversal-entries.type.js';
import type { TTraversalResult } from './extract-traversal-entries.type.js';

import {
  EXPORTS_NAME,
  MODULE_NAME,
  REQUIRE_NAME,
} from './_extract-traversal-entries@shared/_constants/traversal-entries.constant.js';
import { isAstNode } from './_extract-traversal-entries@shared/_utils/is-ast-node/index.js';
import { doesNodeDeclareRequire } from './_utils/does-node-declare-require/index.js';
import { handleSpecificNode } from './_utils/handle-specific-node/index.js';

export function extractTraversalEntries(
  program: Program,
  locator: TSourceLocator
): TTraversalResult {
  type TShadowState = {
    readonly exports: boolean;
    readonly module: boolean;
    readonly require: boolean;
  };

  const FOR_LOOP_TYPES = new Set([
    'ForInStatement',
    'ForOfStatement',
    'ForStatement',
  ]);

  const FOR_EACH_TYPES = new Set(['ForInStatement', 'ForOfStatement']);

  const inlineImports: TModuleImport[] = [];
  const unsupportedSyntaxes: TUnsupportedSyntax[] = [];

  const extendShadowState = (
    state: TShadowState,
    astNode: TAstNode
  ): TShadowState => ({
    exports: state.exports || doesNodeDeclareRequire(astNode, EXPORTS_NAME),
    module: state.module || doesNodeDeclareRequire(astNode, MODULE_NAME),
    require: state.require || doesNodeDeclareRequire(astNode, REQUIRE_NAME),
  });

  const traverseVariableDeclarator = (
    declarator: TAstNode,
    initState: TShadowState,
    idState: TShadowState
  ): void => {
    const id = declarator['id'];
    if (isAstNode(id)) {
      traverseAst(id, idState);
    }
    const init = declarator['init'];
    if (!isAstNode(init)) {
      return;
    }
    const checkNode: TAstNode = {
      declarations: [declarator],
      type: 'VariableDeclaration',
    };
    const effectiveInitState: TShadowState = {
      exports: doesNodeDeclareRequire(checkNode, EXPORTS_NAME)
        ? initState.exports
        : idState.exports,
      module: doesNodeDeclareRequire(checkNode, MODULE_NAME)
        ? initState.module
        : idState.module,
      require: doesNodeDeclareRequire(checkNode, REQUIRE_NAME)
        ? initState.require
        : idState.require,
    };
    traverseAst(init, effectiveInitState);
  };

  const traverseVariableDeclaration = (
    declaration: TAstNode,
    outerState: TShadowState,
    blockState: TShadowState
  ): void => {
    for (const declarator of Object.values(declaration).flat()) {
      if (isAstNode(declarator)) {
        traverseVariableDeclarator(declarator, outerState, blockState);
      }
    }
  };

  const traverseScopedBlock = (
    astNode: TAstNode,
    outerState: TShadowState,
    blockState: TShadowState
  ): void => {
    for (const statement of Object.values(astNode).flat()) {
      if (!isAstNode(statement)) {
        continue;
      }
      const inner =
        statement.type === 'ExportNamedDeclaration' &&
        isAstNode(statement['declaration'])
          ? statement['declaration']
          : statement;
      if (inner.type === 'VariableDeclaration') {
        traverseVariableDeclaration(inner, outerState, blockState);
      } else {
        traverseAst(statement, blockState);
      }
    }
  };

  const traverseForLoop = (
    astNode: TAstNode,
    outerState: TShadowState,
    loopState: TShadowState
  ): void => {
    for (const [key, value] of Object.entries(astNode)) {
      if (!isAstNode(value)) {
        continue;
      }
      if (key === 'right' && FOR_EACH_TYPES.has(astNode.type)) {
        traverseAst(value, outerState);
      } else if (
        key === 'init' &&
        astNode.type === 'ForStatement' &&
        value.type === 'VariableDeclaration'
      ) {
        traverseVariableDeclaration(value, outerState, loopState);
      } else {
        traverseAst(value, loopState);
      }
    }
  };

  const traverseAst = (
    node: Program | TAstNode,
    outerState: TShadowState
  ): void => {
    const astNode: TAstNode = { ...node, type: node.type };
    const nextState = extendShadowState(outerState, astNode);

    handleSpecificNode(
      astNode,
      nextState.require,
      nextState.module,
      nextState.exports,
      locator,
      inlineImports,
      unsupportedSyntaxes
    );

    if (astNode.type === 'Program' || astNode.type === 'BlockStatement') {
      traverseScopedBlock(astNode, outerState, nextState);
      return;
    }

    if (FOR_LOOP_TYPES.has(astNode.type)) {
      traverseForLoop(astNode, outerState, nextState);
      return;
    }

    for (const item of Object.values(astNode).flat()) {
      if (isAstNode(item)) {
        traverseAst(item, nextState);
      }
    }
  };

  traverseAst(program, { exports: false, module: false, require: false });

  return {
    inlineImports,
    unsupportedSyntaxes,
  };
}
