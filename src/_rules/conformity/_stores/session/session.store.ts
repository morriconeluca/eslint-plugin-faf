import nodePath from 'node:path';

import type { TAnchoredOutcome } from '../../_conformity@shared/_types/anchored-outcome.type.js';
import type {
  TSessionLookupResult,
  TSessionMemo,
  TSessionQuery,
  TSessionSaveInput,
} from './session.type.js';

import { readFileSnapshot } from './_session@shared/_utils/read-file-snapshot/index.js';
import { hasMatchingFileFingerprints } from './_utils/match-file-fingerprints/index.js';
import { readFileFingerprints } from './_utils/read-file-fingerprints/index.js';
import { readSourceOverlay } from './_utils/read-source-overlay/index.js';

export const session = (() => {
  const memos = new Map<string, TSessionMemo>();

  const canonicalizePath = (targetPath: string): string =>
    readFileSnapshot(targetPath, 'path').canonicalPath;

  const canonicalizeDirectory = (directory: string): string =>
    readFileSnapshot(directory, 'directory').canonicalPath;

  const collectAncestorPackageJsonPaths = (
    baseDirectory: string
  ): readonly string[] => {
    const candidates: string[] = [];
    let current = nodePath.resolve(baseDirectory);
    let isReachedRoot = false;
    while (!isReachedRoot) {
      candidates.push(nodePath.join(current, 'package.json'));
      const parent = nodePath.dirname(current);
      if (parent === current) {
        isReachedRoot = true;
      } else {
        current = parent;
      }
    }
    return candidates;
  };

  const isWithinDirectory = (directory: string, target: string): boolean => {
    const relative = nodePath.relative(directory, target);
    const isRelativeContained =
      relative !== '..' &&
      !relative.startsWith(`..${nodePath.sep}`) &&
      !nodePath.isAbsolute(relative);
    return relative === '' || isRelativeContained;
  };

  const isTrackedFile = (previous: TSessionMemo, filename: string): boolean => {
    if (
      filename === previous.configPath ||
      previous.fingerprints.watchedFiles.has(filename)
    ) {
      return true;
    }
    for (const origin of previous.treeOrigins) {
      if (isWithinDirectory(origin, filename)) {
        return true;
      }
    }
    return !isWithinDirectory(previous.baseDirectory, filename);
  };

  const isMemoMatching = (
    previous: TSessionMemo | undefined,
    overlayKey: string,
    filename: string
  ): previous is TSessionMemo => {
    if (
      previous === undefined ||
      previous.overrideKey !== overlayKey ||
      !isTrackedFile(previous, filename)
    ) {
      return false;
    }
    return hasMatchingFileFingerprints(previous.fingerprints, {
      treeOrigins: previous.treeOrigins,
      watchedFiles: previous.watchedFiles,
    });
  };

  const canonicalizeByFile = (
    byFile: ReadonlyMap<string, readonly TAnchoredOutcome[]>
  ): ReadonlyMap<string, readonly TAnchoredOutcome[]> => {
    const normalized = new Map<string, TAnchoredOutcome[]>();
    for (const [filePath, outcomes] of byFile) {
      const canonical = canonicalizePath(filePath);
      const existing = normalized.get(canonical);
      if (existing === undefined) {
        normalized.set(canonical, [...outcomes]);
      } else {
        existing.push(...outcomes);
      }
    }
    return normalized;
  };

  return {
    clear(): void {
      memos.clear();
    },

    lookup(query: TSessionQuery): TSessionLookupResult {
      const resolvedConfigPath = nodePath.isAbsolute(query.configPath)
        ? nodePath.normalize(query.configPath)
        : nodePath.resolve(query.workingDirectory, query.configPath);
      const configPath = canonicalizePath(resolvedConfigPath);
      const resolvedFilename = nodePath.isAbsolute(query.filename)
        ? query.filename
        : nodePath.resolve(query.workingDirectory, query.filename);
      const filename = canonicalizePath(resolvedFilename);
      const overlay = readSourceOverlay(filename, query.sourceText);
      const previous = memos.get(configPath);

      return isMemoMatching(previous, overlay.key, filename)
        ? {
            hit: true,
            outcomes: previous.byFile.get(filename) ?? [],
          }
        : {
            configPath,
            filename,
            hit: false,
            overlayKey: overlay.key,
            overlayText: overlay.text,
          };
    },

    save(input: TSessionSaveInput): void {
      const resolvedBase = nodePath.resolve(input.baseDirectory);
      const baseDirectory = canonicalizeDirectory(resolvedBase);
      const configPath = canonicalizePath(input.configPath);
      const treeOrigins = input.treeOrigins.map((origin) =>
        nodePath.resolve(origin) === resolvedBase
          ? baseDirectory
          : canonicalizePath(origin)
      );
      const watchedFilesSet = new Set<string>([
        configPath,
        ...input.loadedFiles.map((filePath) => canonicalizePath(filePath)),
        nodePath.resolve(baseDirectory, 'tsconfig.json'),
        ...collectAncestorPackageJsonPaths(baseDirectory),
        ...input.externalFiles.map((filePath) => canonicalizePath(filePath)),
      ]);
      const watchedFiles = [...watchedFilesSet];
      memos.set(configPath, {
        baseDirectory,
        byFile: canonicalizeByFile(input.byFile),
        configPath,
        fingerprints: readFileFingerprints({
          treeOrigins,
          watchedFiles,
        }),
        overrideKey: input.overrideKey,
        treeOrigins,
        watchedFiles,
      });
    },
  };
})();
