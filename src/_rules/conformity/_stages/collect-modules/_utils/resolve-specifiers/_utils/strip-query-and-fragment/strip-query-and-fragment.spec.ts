import { describe, expect, it } from 'vitest';

import { stripQueryAndFragment } from './strip-query-and-fragment.util.js';

describe('stripQueryAndFragment', () => {
  it('returns input unchanged when no query or fragment exists', () => {
    expect(stripQueryAndFragment('./dep.js')).toBe('./dep.js');
    expect(stripQueryAndFragment('#shared/theme.css')).toBe(
      '#shared/theme.css'
    );
  });

  it('strips query parameters and preserves leading # alias prefix', () => {
    expect(stripQueryAndFragment('./theme.css?inline')).toBe('./theme.css');
    expect(stripQueryAndFragment('#shared/theme.css?v=1')).toBe(
      '#shared/theme.css'
    );
  });

  it('strips #fragment while preserving leading # alias prefix', () => {
    expect(stripQueryAndFragment('./icons.svg#arrow')).toBe('./icons.svg');
    expect(stripQueryAndFragment('#shared/icons.svg#arrow')).toBe(
      '#shared/icons.svg'
    );
  });

  it('strips whichever delimiter appears first when both query and fragment exist', () => {
    expect(stripQueryAndFragment('./icons.svg?v=1#arrow')).toBe('./icons.svg');
    expect(stripQueryAndFragment('#shared/icons.svg#arrow?v=1')).toBe(
      '#shared/icons.svg'
    );
  });
});
