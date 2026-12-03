import nodeFs from 'node:fs';
import nodePath from 'node:path';

export function canonicalizeDirectory(directory: string): string {
  const resolved = nodePath.resolve(directory);
  try {
    return nodeFs.realpathSync(resolved);
  } catch {
    return resolved;
  }
}
