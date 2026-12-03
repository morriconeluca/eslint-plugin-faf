import type {
  ExportDefaultDeclaration,
  Function as OxcFunction,
} from 'oxc-parser';

import type { TRootSymbol } from '../../../../../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TSourceLocator } from '../../../../_extract-script-module-record@shared/_utils/create-source-locator/index.js';

export function extractDefaultDeclaration(
  statement: ExportDefaultDeclaration,
  locator: TSourceLocator,
  symbols: TRootSymbol[],
  seenFunctions: Set<string>,
  importedNames: ReadonlySet<string>
): void {
  const declaration = statement.declaration;

  if (declaration.type === 'ClassDeclaration') {
    const name = declaration.id?.name ?? 'default';
    symbols.push({
      name,
      position: locator(statement.start),
      space: 'value',
    });
    return;
  }

  const extractDefaultFunctionSymbol = (function_: OxcFunction): void => {
    if (function_.id === null) {
      if (seenFunctions.has('default')) {
        return;
      }
      seenFunctions.add('default');
      symbols.push({
        name: 'default',
        position: locator(statement.start),
        space: 'value',
      });
      return;
    }
    const name = function_.id.name;
    if (seenFunctions.has(name)) {
      return;
    }
    seenFunctions.add(name);
    symbols.push({
      name,
      position: locator(function_.id.start),
      space: 'value',
    });
  };

  if (
    declaration.type === 'FunctionDeclaration' ||
    declaration.type === 'TSDeclareFunction'
  ) {
    extractDefaultFunctionSymbol(declaration);
    return;
  }
  if (declaration.type === 'TSInterfaceDeclaration') {
    symbols.push({
      name: declaration.id.name,
      position: locator(declaration.id.start),
      space: 'type',
    });
    return;
  }
  if (declaration.type === 'Identifier') {
    const name = declaration.name;
    const isKnown =
      symbols.some((symbol) => symbol.name === name) || importedNames.has(name);
    if (!isKnown) {
      symbols.push({
        name: 'default',
        position: locator(declaration.start),
        space: 'value',
      });
    }
    return;
  }
  symbols.push({
    name: 'default',
    position: locator(declaration.start),
    space: 'value',
  });
}
