import nodeFs from 'node:fs';
import nodePath from 'node:path';

import type { TReadModuleTextResult } from '../../../../_collect-modules@shared/_types/collect-modules.type.js';

import {
  SCRIPT_EXTENSIONS,
  STYLE_EXTENSIONS,
} from '../../../../_collect-modules@shared/_constants/module-extensions.constant.js';

export function readModuleText(
  baseDirectory: string,
  relativePath: string
): TReadModuleTextResult {
  const isBinaryExtension = (): boolean => {
    const extension = nodePath.posix.extname(relativePath);
    return (
      SCRIPT_EXTENSIONS.every((candidate) => candidate !== extension) &&
      STYLE_EXTENSIONS.every((candidate) => candidate !== extension)
    );
  };

  const decodeModuleBytes = (bytes: Uint8Array): TReadModuleTextResult => {
    try {
      return {
        status: 'text',
        text: new TextDecoder('utf-8', { fatal: true }).decode(bytes),
      };
    } catch (error: unknown) {
      return {
        reason: `Text is not valid UTF-8: ${String(error)}`,
        status: 'undecodable',
      };
    }
  };

  const absolutePath = nodePath.join(baseDirectory, relativePath);
  try {
    const stats = nodeFs.statSync(absolutePath, { throwIfNoEntry: false });
    if (stats === undefined) {
      return { reason: 'File is missing', status: 'missing' };
    }
    if (stats.isDirectory()) {
      return { reason: 'Path is a directory', status: 'directory' };
    }
    if (!stats.isFile()) {
      return { reason: 'Path is not a regular file', status: 'unreadable' };
    }
    if (isBinaryExtension()) {
      const descriptor = nodeFs.openSync(absolutePath, 'r');
      nodeFs.closeSync(descriptor);
      return { status: 'text', text: '' };
    }
    return decodeModuleBytes(nodeFs.readFileSync(absolutePath));
  } catch (error: unknown) {
    return {
      reason: String(error),
      status: 'unreadable',
    };
  }
}
