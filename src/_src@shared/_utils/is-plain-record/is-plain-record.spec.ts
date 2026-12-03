import { describe, expect, it } from 'vitest';

import { isPlainRecord } from './is-plain-record.util.js';

const sampleHandler: unknown = () => {};

describe('isPlainRecord', () => {
  it('returns true for plain objects', () => {
    const emptyRecord: unknown = {};
    const populatedRecord: unknown = { a: 1 };
    const nullPrototypeRecord: unknown = Object.create(null);

    expect(isPlainRecord(emptyRecord)).toBe(true);
    expect(isPlainRecord(populatedRecord)).toBe(true);
    expect(isPlainRecord(nullPrototypeRecord)).toBe(true);
  });

  it('returns false for null', () => {
    expect(isPlainRecord(null)).toBe(false);
  });

  it('returns false for arrays', () => {
    const emptyList: unknown = [];
    const populatedList: unknown = [1, 2, 3];

    expect(isPlainRecord(emptyList)).toBe(false);
    expect(isPlainRecord(populatedList)).toBe(false);
  });

  it('returns false for non-plain objects', () => {
    const dateValue: unknown = new Date();
    const mapValue: unknown = new Map();
    const setValue: unknown = new Set();
    const regexValue: unknown = /abc/u;
    const customPrototypeRecord: unknown = Object.create({ a: 1 });

    expect(isPlainRecord(dateValue)).toBe(false);
    expect(isPlainRecord(mapValue)).toBe(false);
    expect(isPlainRecord(setValue)).toBe(false);
    expect(isPlainRecord(regexValue)).toBe(false);
    expect(isPlainRecord(customPrototypeRecord)).toBe(false);
  });

  it('returns false for primitives and functions', () => {
    const text: unknown = 'string';
    const amount: unknown = 123;
    const flag: unknown = true;

    expect(isPlainRecord(text)).toBe(false);
    expect(isPlainRecord(amount)).toBe(false);
    expect(isPlainRecord(flag)).toBe(false);
    expect(isPlainRecord(undefined)).toBe(false);
    expect(isPlainRecord(sampleHandler)).toBe(false);
  });
});
