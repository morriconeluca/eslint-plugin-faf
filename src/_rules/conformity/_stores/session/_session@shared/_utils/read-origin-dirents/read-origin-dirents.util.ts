import nodeFs from 'node:fs';
import nodePath from 'node:path';

import { assertInvariant } from '../../../../../_conformity@shared/_utils/assert-invariant/index.js';

export function readOriginDirents(origin: string): readonly nodeFs.Dirent[] {
  const ignoredDirectoryNames: ReadonlySet<string> = new Set([
    '.cache',
    '.git',
    '.stryker-tmp',
    'coverage',
    'dist',
    'node_modules',
    'reports',
    'tmp',
  ]);
  const entries: nodeFs.Dirent[] = [];
  const queue: string[] = [origin];

  while (queue.length > 0) {
    const currentDirectory = queue.shift();
    assertInvariant(
      currentDirectory !== undefined,
      'Expected queued origin directory'
    );
    let dirents: nodeFs.Dirent[];
    try {
      dirents = nodeFs.readdirSync(currentDirectory, { withFileTypes: true });
    } catch {
      dirents = [];
    }
    for (const dirent of dirents) {
      entries.push(dirent);
      if (dirent.isDirectory() && !ignoredDirectoryNames.has(dirent.name)) {
        queue.push(nodePath.join(currentDirectory, dirent.name));
      }
    }
  }

  return entries;
}
