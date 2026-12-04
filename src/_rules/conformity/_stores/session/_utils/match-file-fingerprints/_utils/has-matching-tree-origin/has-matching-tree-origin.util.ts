import nodeFs from 'node:fs';
import nodePath from 'node:path';

import type {
  TFileFingerprint,
  TTreeOriginFingerprints,
} from '../../../../_session@shared/_types/file-fingerprint.type.js';

import { readOriginDirents } from '../../../../_session@shared/_utils/read-origin-dirents/index.js';

export function hasMatchingTreeOrigin(
  expected: ReadonlyMap<string, TTreeOriginFingerprints>,
  origin: string
): boolean {
  const isMatchingLstat = (
    expectedItem: TFileFingerprint | undefined,
    entryPath: string
  ): boolean => {
    if (expectedItem === undefined) {
      return false;
    }
    const readLstat = (): nodeFs.Stats | null => {
      try {
        return nodeFs.lstatSync(entryPath, { throwIfNoEntry: false }) ?? null;
      } catch {
        return null;
      }
    };
    const stat = readLstat();
    const mtimeMs = stat?.mtimeMs ?? -1;
    const size = stat?.size ?? -1;
    return expectedItem.mtimeMs === mtimeMs && expectedItem.size === size;
  };

  const expectedOrigin = expected.get(origin);
  if (
    expectedOrigin === undefined ||
    !isMatchingLstat(expectedOrigin.origin, origin)
  ) {
    return false;
  }
  if (expectedOrigin.origin.mtimeMs === -1) {
    return true;
  }

  const dirents = readOriginDirents(origin);
  if (dirents.length !== expectedOrigin.entries.size) {
    return false;
  }
  for (const dirent of dirents) {
    const entryPath = nodePath.join(dirent.parentPath, dirent.name);
    if (!isMatchingLstat(expectedOrigin.entries.get(entryPath), entryPath)) {
      return false;
    }
  }
  return true;
}
