import type { TAstNode } from '../../_extract-traversal-entries@shared/_types/traversal-entries.type.js';

import {
  BINDING_PATTERN_TYPES,
  FUNCTION_AST_TYPES,
  REQUIRE_NAME,
} from '../../_extract-traversal-entries@shared/_constants/traversal-entries.constant.js';
import { isAstNode } from '../../_extract-traversal-entries@shared/_utils/is-ast-node/index.js';

export function doesNodeDeclareRequire(
  node: TAstNode,
  name: string = REQUIRE_NAME
): boolean {
  const FOR_NODE_TYPES = new Set([
    'ForInStatement',
    'ForOfStatement',
    'ForStatement',
  ]);

  const VALUE_NAMESPACE_MEMBER_TYPES = new Set([
    'ClassDeclaration',
    'FunctionDeclaration',
    'TSDeclareFunction',
    'TSEnumDeclaration',
    'VariableDeclaration',
  ]);

  const getRootNamespaceName = (id: TAstNode): null | string => {
    let current = id;
    while (current.type === 'TSQualifiedName') {
      const left = current['left'];
      if (!isAstNode(left)) {
        return null;
      }
      current = left;
    }
    return current.type === 'Identifier' && typeof current['name'] === 'string'
      ? current['name']
      : null;
  };

  const isValueNamespaceMember = (statement: TAstNode): boolean => {
    const inner =
      statement.type === 'ExportNamedDeclaration' &&
      isAstNode(statement['declaration'])
        ? statement['declaration']
        : statement;

    return (
      VALUE_NAMESPACE_MEMBER_TYPES.has(inner.type) ||
      (inner.type === 'TSModuleDeclaration' &&
        isAstNode(inner['body']) &&
        hasNamespaceValueDeclaration(inner['body']))
    );
  };

  const hasNamespaceValueDeclaration = (body: TAstNode): boolean => {
    const statements = body['body'];
    return (
      Array.isArray(statements) &&
      statements.some(
        (statement) => isAstNode(statement) && isValueNamespaceMember(statement)
      )
    );
  };

  const doesPatternBindRequire = (pattern: TAstNode): boolean => {
    let current = pattern;
    while (
      current.type === 'AssignmentPattern' ||
      current.type === 'RestElement'
    ) {
      const inner =
        current.type === 'AssignmentPattern'
          ? current['left']
          : current['argument'];
      if (!isAstNode(inner)) {
        return false;
      }
      current = inner;
    }

    if (current.type === 'Identifier') {
      return current['name'] === name;
    }

    if (current.type === 'ArrayPattern') {
      const elements = current['elements'];
      return (
        Array.isArray(elements) &&
        elements.some(
          (element) => isAstNode(element) && doesPatternBindRequire(element)
        )
      );
    }

    const properties = current['properties'];
    return (
      Array.isArray(properties) &&
      properties.some((property) => {
        if (!isAstNode(property)) {
          return false;
        }
        const next =
          property.type === 'Property'
            ? property['value']
            : property['argument'];
        return isAstNode(next) && doesPatternBindRequire(next);
      })
    );
  };

  const doesTargetDeclareRequire = (statement: TAstNode): boolean => {
    const targetTypes = new Set([
      'ClassDeclaration',
      'FunctionDeclaration',
      'TSEnumDeclaration',
    ]);
    if (targetTypes.has(statement.type)) {
      const id = statement['id'];
      return isAstNode(id) && id['name'] === name;
    }
    if (statement.type === 'TSModuleDeclaration') {
      if (statement['kind'] === 'global') {
        return false;
      }
      const id = statement['id'];
      const body = statement['body'];
      return (
        isAstNode(id) &&
        isAstNode(body) &&
        getRootNamespaceName(id) === name &&
        hasNamespaceValueDeclaration(body)
      );
    }
    return false;
  };

  const doesImportDeclareRequire = (statement: TAstNode): boolean => {
    if (statement['importKind'] === 'type') {
      return false;
    }
    const specifiers = statement['specifiers'];
    return (
      Array.isArray(specifiers) &&
      specifiers.some(
        (specifier) =>
          isAstNode(specifier) &&
          specifier['importKind'] !== 'type' &&
          isAstNode(specifier['local']) &&
          specifier['local']['name'] === name
      )
    );
  };

  const doesStatementDeclareRequire = (statement: TAstNode): boolean => {
    if (statement.type === 'ExportNamedDeclaration') {
      const declaration = statement['declaration'];
      return isAstNode(declaration) && doesStatementDeclareRequire(declaration);
    }
    if (statement.type === 'VariableDeclaration') {
      const declarations = statement['declarations'];
      return (
        Array.isArray(declarations) &&
        declarations.some(
          (declarator) =>
            isAstNode(declarator) &&
            isAstNode(declarator['id']) &&
            doesPatternBindRequire(declarator['id'])
        )
      );
    }
    if (statement.type === 'ImportDeclaration') {
      return doesImportDeclareRequire(statement);
    }
    if (statement.type === 'TSImportEqualsDeclaration') {
      const id = statement['id'];
      return (
        statement['importKind'] !== 'type' &&
        isAstNode(id) &&
        id['name'] === name
      );
    }
    return doesTargetDeclareRequire(statement);
  };

  const doesFunctionDeclareRequire = (functionNode: TAstNode): boolean => {
    const id = functionNode['id'];
    if (isAstNode(id) && id['name'] === name) {
      return true;
    }
    const parameters = functionNode['params'];
    return (
      Array.isArray(parameters) &&
      parameters.some(
        (parameter) =>
          isAstNode(parameter) &&
          BINDING_PATTERN_TYPES.has(parameter.type) &&
          doesPatternBindRequire(parameter)
      )
    );
  };

  const doesForDeclareRequire = (forNode: TAstNode): boolean => {
    const header =
      forNode.type === 'ForStatement' ? forNode['init'] : forNode['left'];
    return isAstNode(header) && doesStatementDeclareRequire(header);
  };

  const doesBlockDeclareRequire = (blockNode: TAstNode): boolean => {
    const body = blockNode['body'];
    return (
      Array.isArray(body) &&
      body.some(
        (statement) =>
          isAstNode(statement) && doesStatementDeclareRequire(statement)
      )
    );
  };

  const doesTargetNodeDeclareRequire = (): boolean => {
    if (node.type === 'Program' || node.type === 'BlockStatement') {
      return doesBlockDeclareRequire(node);
    }
    if (node.type === 'VariableDeclaration') {
      return doesStatementDeclareRequire(node);
    }
    if (FUNCTION_AST_TYPES.has(node.type)) {
      return doesFunctionDeclareRequire(node);
    }
    if (FOR_NODE_TYPES.has(node.type)) {
      return doesForDeclareRequire(node);
    }
    if (node.type === 'CatchClause') {
      const parameter = node['param'];
      return (
        isAstNode(parameter) &&
        BINDING_PATTERN_TYPES.has(parameter.type) &&
        doesPatternBindRequire(parameter)
      );
    }
    return false;
  };

  return doesTargetNodeDeclareRequire();
}
