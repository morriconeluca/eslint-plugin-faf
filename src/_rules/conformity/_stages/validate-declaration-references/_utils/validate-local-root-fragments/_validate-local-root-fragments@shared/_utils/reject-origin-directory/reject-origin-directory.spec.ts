import { describe, expect, it } from 'vitest';

import type { TInventoryItem } from '../../../../../../../_conformity@shared/_types/verification-model.type.js';
import type { TReferenceContext } from '../../../../../_validate-declaration-references@shared/_utils/reject-reference-scope/index.js';

import { rejectOriginDirectory } from './reject-origin-directory.util.js';

const itemOf = (
  id: number,
  path: string,
  kind: 'directory' | 'file'
): TInventoryItem => ({
  depth: 1,
  id,
  isSymlink: false,
  kind,
  parentId: null,
  path,
  preorderEnd: id,
  preorderStart: id,
  realPath: `/project/${path}`,
  treeOrigin: 'src',
});

const buildContext = (items: readonly TInventoryItem[]): TReferenceContext => ({
  aliasPrefixes: [],
  baseDirectory: '/project',
  enumeratedRootNodes: new Map(),
  inventory: {
    items,
    pathToId: new Map(items.map((item) => [item.path, item.id])),
    realPathToId: new Map(items.map((item) => [item.realPath, item.id])),
  },
  ownedOrigins: new Map(),
});

describe('rejectOriginDirectory', () => {
  it('accepts valid self-originating directories and rejects invalid origins', () => {
    const origin = itemOf(0, 'src', 'directory');
    const nested = itemOf(1, 'src/nested', 'directory');
    const file = itemOf(2, 'src/main.ts', 'file');
    const context = buildContext([origin, nested, file]);

    expect(
      rejectOriginDirectory({
        context,
        label: 'Origin directory',
        path: 'src',
        propertyPath: 'faf.locals[0].rootLayers[0]',
      })
    ).toEqual([]);

    expect(
      rejectOriginDirectory({
        context,
        label: 'Origin directory',
        path: 'missing',
        propertyPath: 'faf.locals[0].rootLayers[0]',
      })[0]?.constraint
    ).toBe('configuration/non-existent-path');

    const brokenContext: TReferenceContext = {
      ...context,
      inventory: {
        items: [],
        pathToId: new Map([['ghost', 99]]),
        realPathToId: new Map(),
      },
    };
    expect(
      rejectOriginDirectory({
        context: brokenContext,
        label: 'Origin directory',
        path: 'ghost',
        propertyPath: 'faf.locals[0].rootLayers[0]',
      })[0]?.constraint
    ).toBe('configuration/expected-directory');

    expect(
      rejectOriginDirectory({
        context,
        label: 'Origin directory',
        path: 'src/main.ts',
        propertyPath: 'faf.locals[0].rootLayers[0]',
      })[0]?.constraint
    ).toBe('configuration/expected-directory');

    expect(
      rejectOriginDirectory({
        context,
        label: 'Origin directory',
        path: 'src/nested',
        propertyPath: 'faf.locals[0].rootLayers[0]',
      })[0]?.constraint
    ).toBe('configuration/origin-contained-in-other-tree');

    const physicalItems: readonly TInventoryItem[] = [
      { ...origin, realPath: 'src', treeOrigin: 'src' },
      {
        ...origin,
        id: 1,
        isSymlink: true,
        path: 'src-link',
        realPath: 'src',
        treeOrigin: 'src-link',
      },
      {
        ...origin,
        id: 2,
        isSymlink: true,
        path: 'link-sub',
        realPath: 'src/nested',
        treeOrigin: 'link-sub',
      },
      {
        ...origin,
        id: 3,
        isSymlink: false,
        path: 'SRC',
        realPath: 'src',
        treeOrigin: 'SRC',
      },
      {
        ...origin,
        id: 4,
        isSymlink: false,
        path: 'root-dot',
        realPath: '.',
        treeOrigin: 'root-dot',
      },
      {
        ...origin,
        id: 5,
        isSymlink: false,
        path: 'sub-rel',
        realPath: 'app/sub',
        treeOrigin: 'sub-rel',
      },
      {
        ...origin,
        id: 6,
        isSymlink: false,
        path: 'ext-abs',
        realPath: '/external/sub',
        treeOrigin: 'ext-abs',
      },
    ];
    const overlapContext: TReferenceContext = {
      ...buildContext(physicalItems),
      ownedOrigins: new Map([
        ['link-sub', { localIndex: 0, originKind: 'root-layer' }],
        ['src', { localIndex: 0, originKind: 'root-layer' }],
        ['SRC', { localIndex: 0, originKind: 'root-layer' }],
        ['src-link', { localIndex: 0, originKind: 'root-layer' }],
      ]),
    };

    expect(
      rejectOriginDirectory({
        context: overlapContext,
        label: 'Origin directory',
        path: 'src',
        propertyPath: 'faf.locals[0].rootLayers[0]',
      })
    ).toEqual([]);
    expect(
      rejectOriginDirectory({
        context: overlapContext,
        label: 'Origin directory',
        path: 'src-link',
        propertyPath: 'faf.locals[0].rootLayers[1]',
      })[0]?.constraint
    ).toBe('configuration/overlapping-origins');
    expect(
      rejectOriginDirectory({
        context: overlapContext,
        label: 'Origin directory',
        path: 'link-sub',
        propertyPath: 'faf.locals[0].rootLayers[2]',
      })[0]?.constraint
    ).toBe('configuration/origin-contained-in-other-tree');
    expect(
      rejectOriginDirectory({
        context: overlapContext,
        label: 'Origin directory',
        path: 'SRC',
        propertyPath: 'faf.locals[0].rootLayers[3]',
      })[0]?.constraint
    ).toBe('configuration/overlapping-origins');

    const dotOverlapContext: TReferenceContext = {
      ...buildContext(physicalItems),
      ownedOrigins: new Map([
        ['ext-abs', { localIndex: 0, originKind: 'root-layer' }],
        ['root-dot', { localIndex: 0, originKind: 'root-layer' }],
        ['sub-rel', { localIndex: 0, originKind: 'root-layer' }],
      ]),
    };
    expect(
      rejectOriginDirectory({
        context: dotOverlapContext,
        label: 'Origin directory',
        path: 'sub-rel',
        propertyPath: 'faf.locals[0].rootLayers[1]',
      })[0]?.constraint
    ).toBe('configuration/origin-contained-in-other-tree');
    expect(
      rejectOriginDirectory({
        context: dotOverlapContext,
        label: 'Origin directory',
        path: 'ext-abs',
        propertyPath: 'faf.locals[0].rootLayers[2]',
      })
    ).toEqual([]);
  });
});
