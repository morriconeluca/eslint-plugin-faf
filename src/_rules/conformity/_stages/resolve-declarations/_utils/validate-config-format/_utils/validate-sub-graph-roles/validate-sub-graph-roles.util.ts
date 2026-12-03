import type { TConfigOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import type { TSubGraphRoleEntry } from '../../_validate-config-format@shared/_types/validate-config-format.type.js';

import { isPlainRecord } from '../../../../../../../../_src@shared/_utils/is-plain-record/index.js';
import { translateConfigIssues } from '../../_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';
import { subGraphRolesSchema } from './validate-sub-graph-roles.schema.js';

export function validateSubGraphRoles(
  subGraphRoles: unknown,
  basePath: string
): {
  readonly entries: readonly TSubGraphRoleEntry[];
  readonly outcomes: readonly TConfigOutcome[];
} {
  if (subGraphRoles === undefined) {
    return { entries: [], outcomes: [] };
  }

  const collectEntries = (
    roleItems: readonly unknown[],
    subGraphPath: string
  ): readonly TSubGraphRoleEntry[] => {
    const entries: TSubGraphRoleEntry[] = [];
    for (const [index, item] of roleItems.entries()) {
      if (
        !isPlainRecord(item) ||
        typeof item['name'] !== 'string' ||
        item['name'].length === 0
      ) {
        continue;
      }
      entries.push({ name: item['name'], path: `${subGraphPath}[${index}]` });
    }
    return entries;
  };

  const subGraphPath = `${basePath}.subGraphRoles`;
  const parsed = subGraphRolesSchema.safeParse(subGraphRoles);
  const outcomes = parsed.success
    ? []
    : translateConfigIssues(parsed.error.issues, subGraphRoles, subGraphPath);
  const entries = Array.isArray(subGraphRoles)
    ? collectEntries(subGraphRoles, subGraphPath)
    : [];
  return { entries, outcomes };
}
