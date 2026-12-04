import fs from 'node:fs';
import path from 'node:path';

import type { TEntryKind } from '../../../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TProcessDirentResult } from './process-dirent.type.js';

import { createOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { toPosixPath } from '../../../../../../../../../../_src@shared/_utils/to-posix-path/index.js';
import { assertInvariant } from '../../../../../../../../_conformity@shared/_utils/assert-invariant/index.js';
import { toRelativeRealPath } from '../../../../../../_build-inventory@shared/_utils/to-relative-real-path/index.js';

export function processDirent(
  dirent: fs.Dirent,
  currentDirectoryAbsolute: string,
  resolvedBase: string,
  canonicalBase?: string
): TProcessDirentResult {
  const itemAbsolute = path.join(currentDirectoryAbsolute, dirent.name);
  const itemRelative = toPosixPath(path.relative(resolvedBase, itemAbsolute));

  if (dirent.isSymbolicLink()) {
    try {
      const baseForRealPath = canonicalBase ?? fs.realpathSync(resolvedBase);
      const rawReal = fs.realpathSync(itemAbsolute);
      const realPath = toRelativeRealPath(rawReal, baseForRealPath);
      const targetStat = fs.statSync(rawReal);
      let kind: TEntryKind = 'file';
      if (targetStat.isDirectory()) {
        kind = 'directory';
      }
      return {
        entry: { isSymlink: true, kind, path: itemRelative, realPath },
      };
    } catch (error: unknown) {
      assertInvariant(error instanceof Error, 'Expected file system error');
      return {
        outcome: createOutcome.unverified('unverified/unreadable-entry', {
          detail: error.message,
          element: itemRelative,
          reason: error.message,
        }),
      };
    }
  }

  if (dirent.isDirectory()) {
    return {
      directoryToVisit: itemAbsolute,
      entry: {
        isSymlink: false,
        kind: 'directory',
        path: itemRelative,
        realPath: itemRelative,
      },
    };
  }

  return {
    entry: {
      isSymlink: false,
      kind: 'file',
      path: itemRelative,
      realPath: itemRelative,
    },
  };
}
