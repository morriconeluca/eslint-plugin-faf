import fs from 'node:fs';

import type { TInspectOriginResult } from './inspect-origin.type.js';

import { createOutcome } from '../../../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { assertInvariant } from '../../../../../../../../_conformity@shared/_utils/assert-invariant/index.js';
import { toRelativeRealPath } from '../../../../../../_build-inventory@shared/_utils/to-relative-real-path/index.js';

export function inspectOrigin(
  originAbs: string,
  normalizedOrigin: string,
  resolvedBase: string
): TInspectOriginResult {
  const EXPECTED_FS_ERROR = 'Expected file system error';
  const PROPERTY_PATH_LOCALS = 'faf.locals';

  const unreadableOrigin = (error: Error): TInspectOriginResult => ({
    ok: false,
    outcome: createOutcome.unverified('unverified/unreadable-origin', {
      detail: error.message,
      element: normalizedOrigin,
      reason: error.message,
    }),
  });

  const invalidOrigin = (): TInspectOriginResult => ({
    ok: false,
    outcome: createOutcome.configuration('configuration/invalid-origin', {
      element: normalizedOrigin,
      propertyPath: PROPERTY_PATH_LOCALS,
    }),
  });

  let originLstat: fs.Stats;
  try {
    originLstat = fs.lstatSync(originAbs);
  } catch (error: unknown) {
    assertInvariant(error instanceof Error, EXPECTED_FS_ERROR);
    const isEnoent = 'code' in error && error.code === 'ENOENT';
    if (isEnoent) {
      return {
        ok: false,
        outcome: createOutcome.configuration('configuration/missing-origin', {
          element: normalizedOrigin,
          propertyPath: PROPERTY_PATH_LOCALS,
        }),
      };
    }

    return unreadableOrigin(error);
  }

  let canonicalOrigin: string;
  let isDirectory = originLstat.isDirectory();
  try {
    canonicalOrigin = fs.realpathSync(originAbs);
    if (originLstat.isSymbolicLink()) {
      isDirectory = fs.statSync(canonicalOrigin).isDirectory();
    }
  } catch (error: unknown) {
    assertInvariant(error instanceof Error, EXPECTED_FS_ERROR);
    const isMissingTarget =
      'code' in error && (error.code === 'ENOENT' || error.code === 'ENOTDIR');
    return isMissingTarget ? invalidOrigin() : unreadableOrigin(error);
  }

  if (!isDirectory) {
    return invalidOrigin();
  }

  let canonicalBase: string;
  try {
    canonicalBase = fs.realpathSync(resolvedBase);
  } catch {
    canonicalBase = resolvedBase;
  }

  const logicalRealRelative = toRelativeRealPath(
    canonicalOrigin,
    canonicalBase
  );
  const expectedRelative = normalizedOrigin === '' ? '.' : normalizedOrigin;
  const isOriginSymlink =
    originLstat.isSymbolicLink() || logicalRealRelative !== expectedRelative;

  let originReal: string;
  try {
    originReal = toRelativeRealPath(
      fs.realpathSync.native(canonicalOrigin),
      fs.realpathSync.native(canonicalBase)
    );
  } catch {
    originReal = logicalRealRelative;
  }

  return {
    isSymlink: isOriginSymlink,
    ok: true,
    originReal,
  };
}
