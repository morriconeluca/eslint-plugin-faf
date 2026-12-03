import type { TConfigOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';

import { createOutcome } from '../../../../../../../../_src@shared/_utils/create-outcome/index.js';
import { isPlainRecord } from '../../../../../../../../_src@shared/_utils/is-plain-record/index.js';
import { collectStringDuplicates } from '../../_validate-config-format@shared/_utils/collect-string-duplicates/index.js';
import { translateConfigIssues } from '../../_validate-config-format@shared/_utils/config-diagnostic-codec/index.js';
import { rootFragmentsSchema } from './validate-root-fragments.schema.js';

export function validateRootFragments(
  rootFragments: unknown,
  basePath: string
): readonly TConfigOutcome[] {
  const DUPLICATE_ELEMENT = 'configuration/duplicate-element' as const;

  const findCyclicPath = (
    value: unknown,
    currentPath: string,
    ancestors: Set<object>
  ): null | string => {
    if (typeof value !== 'object' || value === null) {
      return null;
    }
    if (ancestors.has(value)) {
      return currentPath;
    }
    if (!Array.isArray(value) && !isPlainRecord(value)) {
      return null;
    }
    ancestors.add(value);
    const children: readonly (readonly [string, unknown])[] = Array.isArray(
      value
    )
      ? value.map((item, index) => [`${currentPath}[${index}]`, item] as const)
      : Object.entries(value).map(([key, item]) => [
          `${currentPath}.${key}`,
          item,
        ]);
    for (const [nextPath, item] of children) {
      const cycle = findCyclicPath(item, nextPath, ancestors);
      if (cycle !== null) {
        ancestors.delete(value);
        return cycle;
      }
    }
    ancestors.delete(value);
    return null;
  };

  const duplicates = (
    items: unknown,
    pathAt: (index: number) => string
  ): readonly TConfigOutcome[] =>
    Array.isArray(items)
      ? collectStringDuplicates(
          items,
          new Set<string>(),
          pathAt,
          DUPLICATE_ELEMENT
        )
      : [];

  const rootNodeDuplicates = (
    rootNodes: unknown,
    fragmentPath: string
  ): readonly TConfigOutcome[] => {
    if (!Array.isArray(rootNodes)) {
      return [];
    }
    const seen = new Set<string>();
    const outcomes: TConfigOutcome[] = [];
    for (const [tierIndex, tier] of rootNodes.entries()) {
      if (!Array.isArray(tier)) {
        continue;
      }
      outcomes.push(
        ...collectStringDuplicates(
          tier,
          seen,
          (itemIndex) =>
            `${fragmentPath}.rootNodes[${tierIndex}][${itemIndex}]`,
          DUPLICATE_ELEMENT
        )
      );
    }
    return outcomes;
  };

  const edgeDuplicates = (
    edges: unknown,
    edgesPath: string
  ): readonly TConfigOutcome[] => {
    if (!Array.isArray(edges)) {
      return [];
    }
    const outcomes: TConfigOutcome[] = [];
    for (const [index, edge] of edges.entries()) {
      if (!isPlainRecord(edge)) {
        continue;
      }
      const edgePath = `${edgesPath}[${index}]`;
      outcomes.push(
        ...duplicates(
          edge['from'],
          (itemIndex) => `${edgePath}.from[${itemIndex}]`
        ),
        ...duplicates(edge['to'], (itemIndex) => `${edgePath}.to[${itemIndex}]`)
      );
    }
    return outcomes;
  };

  const fragmentDuplicates = (
    fragments: readonly unknown[],
    fragmentsPath: string,
    seenPaths: Set<string>
  ): readonly TConfigOutcome[] => {
    const outcomes: TConfigOutcome[] = [];
    for (const [index, fragment] of fragments.entries()) {
      if (!isPlainRecord(fragment)) {
        continue;
      }
      const fragmentPath = `${fragmentsPath}[${index}]`;
      const fragmentPathValue = fragment['path'];
      if (
        typeof fragmentPathValue === 'string' &&
        fragmentPathValue.length > 0
      ) {
        if (seenPaths.has(fragmentPathValue)) {
          outcomes.push(
            createOutcome.configuration(DUPLICATE_ELEMENT, {
              propertyPath: `${fragmentPath}.path`,
            })
          );
        } else {
          seenPaths.add(fragmentPathValue);
        }
      }
      outcomes.push(
        ...rootNodeDuplicates(fragment['rootNodes'], fragmentPath),
        ...edgeDuplicates(
          fragment['dependencyEdges'],
          `${fragmentPath}.dependencyEdges`
        )
      );
      if (Array.isArray(fragment['subRootFragments'])) {
        outcomes.push(
          ...fragmentDuplicates(
            fragment['subRootFragments'],
            `${fragmentPath}.subRootFragments`,
            seenPaths
          )
        );
      }
    }
    return outcomes;
  };

  if (rootFragments === undefined) {
    return [];
  }
  const propertyPath = `${basePath}.rootFragments`;
  const cyclicPath = findCyclicPath(rootFragments, propertyPath, new Set());
  if (cyclicPath !== null) {
    return [
      createOutcome.configuration('configuration/invalid-type', {
        detail: 'Root fragments declaration contains a circular reference',
        propertyPath: cyclicPath,
      }),
    ];
  }
  const parsed = rootFragmentsSchema.safeParse(rootFragments);
  const formOutcomes = parsed.success
    ? []
    : translateConfigIssues(parsed.error.issues, rootFragments, propertyPath);
  return Array.isArray(rootFragments)
    ? [
        ...formOutcomes,
        ...fragmentDuplicates(rootFragments, propertyPath, new Set<string>()),
      ]
    : formOutcomes;
}
