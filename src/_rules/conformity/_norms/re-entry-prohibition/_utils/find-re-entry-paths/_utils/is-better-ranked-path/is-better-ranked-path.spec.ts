import { describe, expect, it } from 'vitest';

import { isBetterRankedPath } from './is-better-ranked-path.util.js';

describe('isBetterRankedPath', () => {
  const base = {
    chain: ['a/start.ts', 'x.ts', 'b/mid.ts'],
    distance: 2,
    importIndex: 1,
    position: { column: 2, line: 3 },
    specifier: '../b.js',
  };

  it('orders by distance, chain, position, importIndex, and specifier', () => {
    expect(isBetterRankedPath({ ...base, distance: 1 }, base)).toBe(true);
    expect(isBetterRankedPath({ ...base, distance: 3 }, base)).toBe(false);
    expect(
      isBetterRankedPath(
        { ...base, chain: ['a/start.ts', 'a.ts', 'b/mid.ts'] },
        base
      )
    ).toBe(true);
    expect(
      isBetterRankedPath(
        { ...base, chain: ['a/start.ts', 'z.ts', 'b/mid.ts'] },
        base
      )
    ).toBe(false);
    expect(
      isBetterRankedPath(
        { ...base, chain: ['a/start.ts', 'x.ts', 'b/mid.ts'], importIndex: 0 },
        { ...base, chain: ['a/start.ts', 'x.ts'] }
      )
    ).toBe(true);
    expect(
      isBetterRankedPath({ ...base, position: { column: 2, line: 2 } }, base)
    ).toBe(true);
    expect(isBetterRankedPath({ ...base, importIndex: 0 }, base)).toBe(true);
    expect(isBetterRankedPath({ ...base, importIndex: 2 }, base)).toBe(false);
    expect(isBetterRankedPath({ ...base, specifier: '../a.js' }, base)).toBe(
      true
    );
    expect(isBetterRankedPath({ ...base, specifier: '../c.js' }, base)).toBe(
      false
    );
    expect(isBetterRankedPath(base, base)).toBe(false);
  });
});
