import type { ExportDefaultDeclaration } from 'oxc-parser';

import type {
  TModuleExport,
  TRootSymbol,
} from '../../../../../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TImportedBinding } from '../../../../_extract-script-module-record@shared/_types/imported-binding.type.js';
import type { TSourceLocator } from '../../../../_extract-script-module-record@shared/_utils/create-source-locator/index.js';

import {
  DEFAULT_NAME,
  IMPORTED_BINDING_ORIGIN,
  LOCAL_SYMBOL_ORIGIN,
  NAMESPACE_ORIGIN,
} from '../../_extract-module-exports@shared/_constants/module-exports.constant.js';

export function extractDefaultExport(
  statement: ExportDefaultDeclaration,
  rootSymbols: readonly TRootSymbol[],
  importedBindings: ReadonlyMap<string, TImportedBinding>,
  locator: TSourceLocator
): TModuleExport {
  const declaration = statement.declaration;
  const position = locator(statement.start);

  if (
    declaration.type === 'ClassDeclaration' ||
    declaration.type === 'FunctionDeclaration' ||
    declaration.type === 'TSDeclareFunction'
  ) {
    const symbolName = declaration.id?.name ?? DEFAULT_NAME;
    return {
      exportedName: DEFAULT_NAME,
      isTypeOnly: false,
      origin: { symbolName, type: LOCAL_SYMBOL_ORIGIN },
      position,
    };
  }

  if (declaration.type === 'TSInterfaceDeclaration') {
    return {
      exportedName: DEFAULT_NAME,
      isTypeOnly: true,
      origin: { symbolName: declaration.id.name, type: LOCAL_SYMBOL_ORIGIN },
      position,
    };
  }

  const extractIdentifierDefaultExport = (name: string): TModuleExport => {
    const binding = importedBindings.get(name);
    if (binding !== undefined) {
      if (binding.isNamespace) {
        return {
          exportedName: DEFAULT_NAME,
          isTypeOnly: binding.isTypeOnly,
          origin: { specifier: binding.specifier, type: NAMESPACE_ORIGIN },
          position,
        };
      }
      return {
        exportedName: DEFAULT_NAME,
        isTypeOnly: binding.isTypeOnly,
        origin: {
          importedName: binding.importedName,
          specifier: binding.specifier,
          type: IMPORTED_BINDING_ORIGIN,
        },
        position,
      };
    }
    const matching = rootSymbols.filter((symbol) => symbol.name === name);
    const isTypeOnly =
      matching.length > 0 &&
      matching.every((symbol) => symbol.space === 'type');
    return {
      exportedName: DEFAULT_NAME,
      isTypeOnly,
      origin: { symbolName: name, type: LOCAL_SYMBOL_ORIGIN },
      position,
    };
  };

  if (declaration.type === 'Identifier') {
    return extractIdentifierDefaultExport(declaration.name);
  }

  return {
    exportedName: DEFAULT_NAME,
    isTypeOnly: false,
    origin: { symbolName: DEFAULT_NAME, type: LOCAL_SYMBOL_ORIGIN },
    position,
  };
}
