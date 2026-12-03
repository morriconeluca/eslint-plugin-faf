import type { TRankedPath } from './is-better-ranked-path.type.js';

import { compareOrdinal } from '../../../../../../_conformity@shared/_utils/compare-ordinal/index.js';
import { compareSourceLocations } from '../../../../../../_conformity@shared/_utils/compare-source-locations/index.js';

export function isBetterRankedPath(
  candidate: TRankedPath,
  incumbent: TRankedPath
): boolean {
  if (candidate.distance !== incumbent.distance) {
    return candidate.distance < incumbent.distance;
  }
  for (const [index, leftSegment] of candidate.chain.entries()) {
    const rightSegment = incumbent.chain[index];
    if (rightSegment === undefined) {
      break;
    }
    const comparison = compareOrdinal(leftSegment, rightSegment);
    if (comparison !== 0) {
      return comparison < 0;
    }
  }
  const positionComparison = compareSourceLocations(
    candidate.position,
    incumbent.position
  );
  if (positionComparison !== 0) {
    return positionComparison < 0;
  }
  return candidate.importIndex === incumbent.importIndex
    ? compareOrdinal(candidate.specifier, incumbent.specifier) < 0
    : candidate.importIndex < incumbent.importIndex;
}
