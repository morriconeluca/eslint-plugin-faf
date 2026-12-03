import { describe, expect, it } from 'vitest';

import type { TRawInventoryEntry } from '../../../../../../_conformity@shared/_types/verification-model.type.js';

import { inventoryFromEntries } from '../../../../_classify-taxonomy@shared/_mocks/inventory-from-entries.mock.js';
import { collectForeignDomains } from './collect-foreign-domains.util.js';

const createRawEntry = (
  path: string,
  kind: 'directory' | 'file'
): TRawInventoryEntry => ({
  isSymlink: false,
  kind,
  path,
  realPath: path,
});

describe('collectForeignDomains', () => {
  it('collects foreign domain directory and recursive descendant files and subdirectories', () => {
    const raw: TRawInventoryEntry[] = [
      createRawEntry('src', 'directory'),
      createRawEntry('src/_tooling', 'directory'),
      createRawEntry('src/_tooling/nested', 'directory'),
      createRawEntry('src/_tooling/tool.ts', 'file'),
      createRawEntry('src/_tooling/nested/config.json', 'file'),
      createRawEntry('src/main.ts', 'file'),
    ];

    const buildResult = inventoryFromEntries(raw, ['src']);
    const inventory = buildResult;
    const originId = inventory.pathToId.get('src') ?? 0;
    const originItem = inventory.items[originId];
    if (originItem === undefined) {
      expect(originItem).toBeDefined();
      return;
    }

    const result = collectForeignDomains(
      inventory,
      inventory.items,
      originItem,
      ['src/_tooling']
    );

    expect(result.domainPaths.has('src/_tooling')).toBe(true);
    expect(result.domainPaths.has('src/_tooling/nested')).toBe(true);
    expect(result.nodePaths.has('src/_tooling/tool.ts')).toBe(true);
    expect(result.nodePaths.has('src/_tooling/nested/config.json')).toBe(true);
    expect(result.nodePaths.has('src/main.ts')).toBe(false);
  });

  it('ignores nonexistent paths or paths that resolve to files or outside origin', () => {
    const raw: TRawInventoryEntry[] = [
      createRawEntry('src', 'directory'),
      createRawEntry('src/file.ts', 'file'),
      createRawEntry('other', 'directory'),
    ];

    const buildResult = inventoryFromEntries(raw, ['src', 'other']);
    const inventory = buildResult;
    const originId = inventory.pathToId.get('src') ?? 0;
    const originItem = inventory.items[originId];
    if (originItem === undefined) {
      expect(originItem).toBeDefined();
      return;
    }

    const result = collectForeignDomains(
      inventory,
      inventory.items,
      originItem,
      ['nonexistent', 'src/file.ts', 'other']
    );

    expect(result.domainItemIds.size).toBe(0);
    expect(result.nodeItemIds.size).toBe(0);
  });

  it('ignores originItem when listed in foreignDomains without poisoning its subtree', () => {
    const raw: TRawInventoryEntry[] = [
      createRawEntry('src', 'directory'),
      createRawEntry('src/_tooling', 'directory'),
      createRawEntry('src/_tooling/tool.ts', 'file'),
      createRawEntry('src/main.ts', 'file'),
    ];
    const inventory = inventoryFromEntries(raw, ['src']);
    const originId = inventory.pathToId.get('src') ?? 0;
    const originItem = inventory.items[originId];
    if (originItem === undefined) {
      expect(originItem).toBeDefined();
      return;
    }

    const result = collectForeignDomains(
      inventory,
      inventory.items,
      originItem,
      ['src', 'src/_tooling']
    );

    expect([...result.domainPaths]).toEqual(['src/_tooling']);
    expect([...result.nodePaths]).toEqual(['src/_tooling/tool.ts']);
  });
});
