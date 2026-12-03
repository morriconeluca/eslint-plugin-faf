import type { TFileFingerprints } from '../../_session@shared/_types/file-fingerprint.type.js';
import type { TMatchFileFingerprintsInput } from './match-file-fingerprints.type.js';

import { hasMatchingTreeOrigin } from './_utils/has-matching-tree-origin/index.js';
import { hasMatchingWatchedFiles } from './_utils/has-matching-watched-files/index.js';

export function hasMatchingFileFingerprints(
  expected: TFileFingerprints,
  input: TMatchFileFingerprintsInput
): boolean {
  if (
    !hasMatchingWatchedFiles(expected.watchedFiles, input.watchedFiles ?? [])
  ) {
    return false;
  }
  const treeOrigins = input.treeOrigins ?? [];
  for (const origin of treeOrigins) {
    if (!hasMatchingTreeOrigin(expected.treeOrigins, origin)) {
      return false;
    }
  }
  return true;
}
