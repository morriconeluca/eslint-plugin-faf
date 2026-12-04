import nodeFs from 'node:fs';
import nodePath from 'node:path';

import type { TFileSnapshot } from './read-file-snapshot.type.js';

export function readFileSnapshot(
  targetPath: string,
  mode: 'directory' | 'file' | 'path' = 'file'
): TFileSnapshot {
  const canonicalizeDirectory = (directory: string): string => {
    let current = directory;
    const trailing: string[] = [];

    for (;;) {
      try {
        return nodePath.join(nodeFs.realpathSync(current), ...trailing);
      } catch {
        const parent = nodePath.dirname(current);
        if (parent === current) {
          return directory;
        }
        trailing.unshift(nodePath.basename(current));
        current = parent;
      }
    }
  };

  const resolved = nodePath.resolve(targetPath);
  if (mode === 'directory') {
    return { canonicalPath: canonicalizeDirectory(resolved), present: false };
  }
  const directory = nodePath.dirname(resolved);
  const canonicalPath =
    directory === resolved
      ? resolved
      : nodePath.join(
          canonicalizeDirectory(directory),
          nodePath.basename(resolved)
        );
  if (mode === 'path') {
    return { canonicalPath, present: false };
  }

  try {
    const text = nodeFs.readFileSync(resolved, 'utf8');
    return {
      canonicalPath,
      present: true,
      text,
    };
  } catch {
    return { canonicalPath, present: false };
  }
}
