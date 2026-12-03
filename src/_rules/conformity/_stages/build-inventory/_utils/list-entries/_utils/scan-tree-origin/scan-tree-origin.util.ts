import fs from 'node:fs';
import path from 'node:path';

import type { TOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TRawInventoryEntry } from '../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TScanTreeOriginResult } from './scan-tree-origin.type.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { toPosixPath } from '../../../../../../../../_src@shared/_utils/to-posix-path/index.js';
import { assertInvariant } from '../../../../../../_conformity@shared/_utils/assert-invariant/index.js';
import { compareOrdinal } from '../../../../../../_conformity@shared/_utils/compare-ordinal/index.js';
import { inspectOrigin } from './_utils/inspect-origin/index.js';
import { processDirent } from './_utils/process-dirent/index.js';

export function scanTreeOrigin(
  rawOrigin: string,
  resolvedBase: string
): TScanTreeOriginResult {
  const posixOrigin = toPosixPath(rawOrigin);
  const withoutPrefix = posixOrigin.startsWith('./')
    ? posixOrigin.slice(2)
    : posixOrigin;
  const normalizedOrigin =
    withoutPrefix.endsWith('/') && withoutPrefix.length > 1
      ? withoutPrefix.slice(0, -1)
      : withoutPrefix;

  const originAbs = path.resolve(resolvedBase, normalizedOrigin);
  let canonicalBase = resolvedBase;
  try {
    canonicalBase = fs.realpathSync(resolvedBase);
  } catch {
    canonicalBase = resolvedBase;
  }
  const entries: TRawInventoryEntry[] = [];
  const outcomes: TOutcome[] = [];

  const inspection = inspectOrigin(originAbs, normalizedOrigin, resolvedBase);

  if (!inspection.ok) {
    outcomes.push(inspection.outcome);
    return { entries, outcomes };
  }

  entries.push({
    isSymlink: inspection.isSymlink,
    kind: 'directory',
    path: normalizedOrigin,
    realPath: inspection.originReal,
  });

  if (inspection.isSymlink) {
    return { entries, outcomes };
  }

  const queue: string[] = [originAbs];

  const processDirectory = (
    currentDirectoryAbsolute: string
  ): {
    readonly directoriesToVisit: readonly string[];
    readonly entries: readonly TRawInventoryEntry[];
    readonly outcomes: readonly TOutcome[];
  } => {
    let directoryEntries: fs.Dirent[];
    try {
      directoryEntries = fs.readdirSync(currentDirectoryAbsolute, {
        withFileTypes: true,
      });
    } catch (error: unknown) {
      assertInvariant(error instanceof Error, 'Expected file system error');
      const relativeDirectory = toPosixPath(
        path.relative(resolvedBase, currentDirectoryAbsolute)
      );
      return {
        directoriesToVisit: [],
        entries: [],
        outcomes: [
          createOutcome.unverified('unverified/unreadable-entry', {
            detail: error.message,
            element: relativeDirectory,
            reason: error.message,
          }),
        ],
      };
    }

    directoryEntries.sort((left, right) =>
      compareOrdinal(left.name, right.name)
    );

    const stepEntries: TRawInventoryEntry[] = [];
    const stepOutcomes: TOutcome[] = [];
    const stepDirectories: string[] = [];

    for (const dirent of directoryEntries) {
      const result = processDirent(
        dirent,
        currentDirectoryAbsolute,
        resolvedBase,
        canonicalBase
      );
      if (result.entry !== undefined) {
        stepEntries.push(result.entry);
      }
      if (result.outcome !== undefined) {
        stepOutcomes.push(result.outcome);
      }
      if (result.directoryToVisit !== undefined) {
        stepDirectories.push(result.directoryToVisit);
      }
    }

    return {
      directoriesToVisit: stepDirectories,
      entries: stepEntries,
      outcomes: stepOutcomes,
    };
  };

  while (queue.length > 0) {
    const currentDirectoryAbsolute = queue.shift();
    assertInvariant(
      currentDirectoryAbsolute !== undefined,
      'Queue cannot be empty'
    );

    const step = processDirectory(currentDirectoryAbsolute);
    for (const outcome of step.outcomes) {
      outcomes.push(outcome);
    }
    for (const entry of step.entries) {
      entries.push(entry);
    }
    for (const directory of step.directoriesToVisit) {
      queue.push(directory);
    }
  }

  return { entries, outcomes };
}
