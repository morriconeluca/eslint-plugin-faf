import nodeFs from 'node:fs';
import nodePath from 'node:path';

import type {
  TFileFingerprint,
  TFileFingerprints,
  TTreeOriginFingerprints,
} from '../../_session@shared/_types/file-fingerprint.type.js';
import type { TReadFileFingerprintsInput } from './read-file-fingerprints.type.js';

import { readOriginDirents } from '../../_session@shared/_utils/read-origin-dirents/index.js';

export function readFileFingerprints(
  input: TReadFileFingerprintsInput
): TFileFingerprints {
  const readStatFingerprint = (filePath: string): TFileFingerprint => {
    try {
      const stat = nodeFs.statSync(filePath, { throwIfNoEntry: false });
      return stat === undefined
        ? { mtimeMs: -1, path: filePath, size: -1 }
        : { mtimeMs: stat.mtimeMs, path: filePath, size: stat.size };
    } catch {
      return { mtimeMs: -1, path: filePath, size: -1 };
    }
  };

  const readLstatFingerprint = (filePath: string): TFileFingerprint => {
    try {
      const stat = nodeFs.lstatSync(filePath, { throwIfNoEntry: false });
      return stat === undefined
        ? { mtimeMs: -1, path: filePath, size: -1 }
        : { mtimeMs: stat.mtimeMs, path: filePath, size: stat.size };
    } catch {
      return { mtimeMs: -1, path: filePath, size: -1 };
    }
  };

  const watchedFiles = new Map<string, TFileFingerprint>();
  const watchedInput = input.watchedFiles ?? [];
  for (const filePath of watchedInput) {
    watchedFiles.set(filePath, readStatFingerprint(filePath));
  }

  const treeOrigins = new Map<string, TTreeOriginFingerprints>();
  const originInput = input.treeOrigins ?? [];
  for (const origin of originInput) {
    const originFingerprint = readLstatFingerprint(origin);
    const entries = new Map<string, TFileFingerprint>();
    if (originFingerprint.mtimeMs !== -1) {
      for (const dirent of readOriginDirents(origin)) {
        const entryPath = nodePath.join(dirent.parentPath, dirent.name);
        entries.set(entryPath, readLstatFingerprint(entryPath));
      }
    }
    treeOrigins.set(origin, { entries, origin: originFingerprint });
  }

  return { treeOrigins, watchedFiles };
}
