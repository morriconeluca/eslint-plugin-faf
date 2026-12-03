import { describe, expect, it } from 'vitest';

import { collectSubpathTargets } from './collect-subpath-targets.util.js';

describe('collectSubpathTargets', () => {
  it('extracts local base for a single wildcard pattern target', () => {
    const result = collectSubpathTargets(
      './src/_src@shared/*',
      '#shared/*',
      true
    );

    expect('targets' in result && result.targets).toEqual(['src/_src@shared']);
  });

  it('extracts local base for an exact path target without wildcard', () => {
    const result = collectSubpathTargets('./src/main.ts', '#entry', false);

    expect('targets' in result && result.targets).toEqual(['src/main.ts']);
  });

  it('preserves external library marker alongside local targets while skipping null', () => {
    const value = {
      browser: 'external-browser-lib',
      default: null,
      node: './src/_src@shared/*',
    };

    const result = collectSubpathTargets(value, '#shared/*', true);

    expect('targets' in result && result.targets).toEqual([
      '<external>',
      'src/_src@shared',
    ]);
  });

  it('traverses nested conditional objects and arrays recursively', () => {
    const value = {
      node: {
        import: ['./src/_src@shared/*', './fallback/*'],
        require: './dist/cjs/*',
      },
    };

    const result = collectSubpathTargets(value, '#shared/*', true);

    expect('targets' in result && result.targets).toEqual([
      'src/_src@shared',
      'fallback',
      'dist/cjs',
    ]);
  });

  it('deduplicates identical resolved local targets', () => {
    const value = {
      import: './src/_src@shared/*',
      require: './src/_src@shared/*',
    };

    const result = collectSubpathTargets(value, '#shared/*', true);

    expect('targets' in result && result.targets).toEqual(['src/_src@shared']);
  });

  it('rejects invalid value types with complete outcome metadata', () => {
    const result = collectSubpathTargets(123, '#invalid-type', false);

    expect('outcome' in result && result.outcome).toEqual({
      constraint: 'configuration/invalid-alias-source',
      element: 'package.json',
      family: 'configuration',
      message:
        "'package.json' must declare valid imports with subpath keys: Invalid package.json imports target type: number",
      normativeReference: 'FAF §7.4',
      propertyPath: 'imports.#invalid-type',
    });
  });

  it.each([
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: false,
      key: '#empty',
      value: '',
    },
    {
      expectedConstraint: 'configuration/unresolvable-alias-base',
      hasWildcardKey: true,
      key: '#broken',
      value: './src/*/unresolvable',
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: false,
      key: '#nested-invalid',
      value: { node: { import: 123 } },
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: false,
      key: '#parent',
      value: '../external',
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: false,
      key: '#abs',
      value: '/absolute/path',
    },
    {
      expectedConstraint: 'configuration/unresolvable-alias-base',
      hasWildcardKey: true,
      key: '#no-wildcard',
      value: './src/no-wildcard.ts',
    },
    {
      expectedConstraint: 'configuration/unresolvable-alias-base',
      hasWildcardKey: true,
      key: '#no-slash',
      value: './src/no-slash*',
    },
    {
      expectedConstraint: 'configuration/unresolvable-alias-base',
      hasWildcardKey: true,
      key: '#double-wildcard',
      value: './src/*/*',
    },
    {
      expectedConstraint: 'configuration/unresolvable-alias-base',
      hasWildcardKey: false,
      key: '#exact-wildcard',
      value: './src/*',
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: false,
      key: '#dot',
      value: '.',
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: false,
      key: '#dotdot',
      value: '..',
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: true,
      key: '#local-parent/*',
      value: './src/../shared/*',
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: true,
      key: '#local-dot/*',
      value: './src/./shared/*',
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: true,
      key: '#local-empty/*',
      value: './src//shared/*',
    },
    {
      expectedConstraint: 'configuration/invalid-alias-source',
      hasWildcardKey: true,
      key: '#local-backslash/*',
      value: './src\\shared/*',
    },
  ])(
    'fails with $expectedConstraint when target is invalid',
    ({ expectedConstraint, hasWildcardKey, key, value }) => {
      const result = collectSubpathTargets(value, key, hasWildcardKey);

      expect('outcome' in result && result.outcome.constraint).toBe(
        expectedConstraint
      );
    }
  );

  it('normalizes root dot and trailing slashes in resolved local targets', () => {
    expect(collectSubpathTargets('./*', '#root/*', true)).toEqual({
      targets: ['.'],
    });
    expect(
      collectSubpathTargets('./src/_src@shared/', '#shared', false)
    ).toEqual({
      targets: ['src/_src@shared'],
    });
    expect(collectSubpathTargets('./', '#root', false)).toEqual({
      targets: ['.'],
    });
  });
});
