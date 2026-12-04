import type {
  TSourceLocation,
  TSymbolOutcome,
} from '../../../../_src@shared/_utils/create-outcome/index.js';
import type {
  TModuleExport,
  TModuleImport,
  TModuleRecord,
} from '../../_conformity@shared/_types/verification-model.type.js';

import { compareOrdinal } from '../../_conformity@shared/_utils/compare-ordinal/index.js';
import { compareSourceLocations } from '../../_conformity@shared/_utils/compare-source-locations/index.js';
import { RE_EXPORT_IMPORT_KINDS } from './re-export-prohibition.constant.js';

const dedupeSourceLocations = (
  locations: readonly TSourceLocation[]
): readonly TSourceLocation[] => {
  const sorted = [...locations];
  sorted.sort(compareSourceLocations);
  const deduped: TSourceLocation[] = [];

  for (const position of sorted) {
    const last = deduped.at(-1);
    if (last === undefined || compareSourceLocations(last, position) !== 0) {
      deduped.push(position);
    }
  }

  return deduped;
};

const collectStatementBoundaries = (
  record: TModuleRecord
): readonly TSourceLocation[] => {
  const boundaries: TSourceLocation[] = Array.from(
    record.imports,
    (moduleImport) => moduleImport.position
  );
  for (const symbol of record.symbols) {
    boundaries.push(symbol.position);
  }
  for (const moduleExport of record.exports) {
    if (moduleExport.origin.type === 'local-symbol') {
      boundaries.push(moduleExport.position);
    }
  }

  boundaries.sort(compareSourceLocations);
  return boundaries;
};

const findNextBoundary = (
  position: TSourceLocation,
  boundaries: readonly TSourceLocation[]
): TSourceLocation | undefined =>
  boundaries.find((boundary) => compareSourceLocations(boundary, position) > 0);

const isExportMatchedByDirectReExport = (
  directReExport: TModuleImport,
  upperBound: TSourceLocation | undefined,
  moduleExport: TModuleExport
): boolean => {
  const isMatchesSpecifier =
    'specifier' in moduleExport.origin &&
    moduleExport.origin.specifier === directReExport.specifier;
  if (!isMatchesSpecifier) {
    return false;
  }

  if (directReExport.isTypeOnly && !moduleExport.isTypeOnly) {
    return false;
  }

  if (
    directReExport.kind === 'export-all-from' ||
    moduleExport.origin.type === 'export-all'
  ) {
    return (
      compareSourceLocations(directReExport.position, moduleExport.position) ===
      0
    );
  }

  if (
    compareSourceLocations(directReExport.position, moduleExport.position) > 0
  ) {
    return false;
  }

  return (
    upperBound === undefined ||
    compareSourceLocations(moduleExport.position, upperBound) < 0
  );
};

const hasMatchingDirectReExport = (
  directReExport: TModuleImport,
  upperBound: TSourceLocation | undefined,
  reExports: readonly TModuleExport[],
  handledExports: Set<TModuleExport>
): boolean => {
  let hasMatch = false;

  for (const moduleExport of reExports) {
    const isEligible =
      !handledExports.has(moduleExport) &&
      isExportMatchedByDirectReExport(directReExport, upperBound, moduleExport);

    if (!isEligible) {
      continue;
    }

    handledExports.add(moduleExport);
    hasMatch = true;
  }

  return hasMatch;
};

export function collectReExportPositions(
  record: TModuleRecord
): readonly TSourceLocation[] {
  const directReExports: TModuleImport[] = [];
  for (const moduleImport of record.imports) {
    if (RE_EXPORT_IMPORT_KINDS.has(moduleImport.kind)) {
      directReExports.push(moduleImport);
    }
  }
  directReExports.sort((left, right) =>
    compareSourceLocations(left.position, right.position)
  );

  const reExports: TModuleExport[] = [];
  for (const moduleExport of record.exports) {
    if (moduleExport.origin.type !== 'local-symbol') {
      reExports.push(moduleExport);
    }
  }

  if (reExports.length === 0) {
    return [];
  }

  const boundaries = collectStatementBoundaries(record);
  const positions: TSourceLocation[] = [];
  const handledExports = new Set<TModuleExport>();

  for (const directReExport of directReExports) {
    const upperBound = findNextBoundary(directReExport.position, boundaries);
    if (
      hasMatchingDirectReExport(
        directReExport,
        upperBound,
        reExports,
        handledExports
      )
    ) {
      positions.push({ column: 1, line: directReExport.position.line });
    }
  }

  for (const moduleExport of reExports) {
    if (!handledExports.has(moduleExport)) {
      positions.push({ column: 1, line: moduleExport.position.line });
    }
  }

  return dedupeSourceLocations(positions);
}

export function compareSymbolOutcomes(
  left: TSymbolOutcome,
  right: TSymbolOutcome
): number {
  const elementComparison = compareOrdinal(left.element, right.element);
  if (elementComparison !== 0) {
    return elementComparison;
  }
  const positionComparison = compareSourceLocations(
    left.position ?? { column: 0, line: 0 },
    right.position ?? { column: 0, line: 0 }
  );
  return positionComparison === 0
    ? compareOrdinal(left.message, right.message)
    : positionComparison;
}
