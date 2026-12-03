import nodePath from 'node:path';

import type { TSourceLocation } from '../../../../_src@shared/_utils/create-outcome/index.js';
import type { TAnchoredOutcome } from '../../_conformity@shared/_types/anchored-outcome.type.js';
import type {
  TAnchorOutcomesInput,
  TAnchorOutcomesResult,
} from './anchor-outcomes.type.js';

import { toPosixPath } from '../../../../_src@shared/_utils/to-posix-path/index.js';
import { selectAnchorPath } from './_utils/select-anchor-path/index.js';
import { compareAnchoredOutcomes } from './anchor-outcomes.util.js';

export function anchorOutcomes(
  input: TAnchorOutcomesInput
): TAnchorOutcomesResult {
  const fileStart: TSourceLocation = { column: 1, line: 1 };
  const anchored: TAnchoredOutcome[] = [];
  for (const outcome of input.outcomes) {
    const anchorPath = selectAnchorPath({
      baseDirectory: input.baseDirectory,
      configPath: input.configPath,
      inventory: input.inventory,
      model: input.model,
      outcome,
    });
    const elementRelative = toPosixPath(
      nodePath.isAbsolute(outcome.element)
        ? nodePath.relative(input.baseDirectory, outcome.element)
        : outcome.element
    );
    const anchorRelative = toPosixPath(
      nodePath.relative(input.baseDirectory, anchorPath)
    );
    const isSameFile = elementRelative === anchorRelative;
    const isConfigAnchor =
      outcome.family === 'configuration' && anchorPath === input.configPath;
    const isAnchoredAtTarget = isSameFile || isConfigAnchor;
    anchored.push({
      anchorPath,
      outcome,
      position:
        isAnchoredAtTarget && outcome.position !== undefined
          ? outcome.position
          : fileStart,
    });
  }
  anchored.sort(compareAnchoredOutcomes);
  const byFile = new Map<string, TAnchoredOutcome[]>();
  for (const item of anchored) {
    const existing = byFile.get(item.anchorPath) ?? [];
    byFile.set(item.anchorPath, [...existing, item]);
  }
  return { byFile, outcomes: anchored };
}
