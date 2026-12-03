import type { TUnverifiedOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TImportResolution,
  TModuleImport,
  TModuleRecord,
  TUnsupportedSyntax,
} from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';

import { createOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';

export function collectRecordUnverifiedOutcomes(
  relativePath: string,
  record: TModuleRecord,
  resolutions: readonly TImportResolution[]
): readonly TUnverifiedOutcome[] {
  const unresolvedImportOutcome = (
    reason: string,
    importItem: TModuleImport | undefined
  ): TUnverifiedOutcome => {
    const isNonLiteral = importItem?.kind === 'non-literal-dynamic-import';
    const position = importItem?.position;
    return isNonLiteral
      ? createOutcome.unverified('unverified/non-literal-dynamic-import', {
          element: relativePath,
          ...(position !== undefined && { position }),
          reason,
        })
      : createOutcome.unverified('unverified/unresolved-import', {
          detail: reason,
          element: relativePath,
          ...(position !== undefined && { position }),
          reason,
        });
  };

  const unsupportedSyntaxOutcome = (
    syntax: TUnsupportedSyntax
  ): TUnverifiedOutcome =>
    createOutcome.unverified('unverified/unsupported-syntax', {
      detail: syntax.description,
      element: relativePath,
      position: syntax.position,
      reason: syntax.description,
    });

  const hasUnsupportedSyntaxAt = (
    importItem: TModuleImport | undefined
  ): boolean =>
    importItem !== undefined &&
    importItem.specifier === null &&
    record.unsupportedSyntaxes.some(
      (syntax) =>
        syntax.position.line === importItem.position.line &&
        syntax.position.column === importItem.position.column
    );

  const outcomes: TUnverifiedOutcome[] = [];
  for (const resolution of resolutions) {
    const importItem = record.imports[resolution.importIndex];
    if (
      resolution.target.type !== 'unresolved' ||
      hasUnsupportedSyntaxAt(importItem)
    ) {
      continue;
    }
    outcomes.push(
      unresolvedImportOutcome(resolution.target.reason, importItem)
    );
  }
  for (const syntax of record.unsupportedSyntaxes) {
    outcomes.push(unsupportedSyntaxOutcome(syntax));
  }
  return outcomes;
}
