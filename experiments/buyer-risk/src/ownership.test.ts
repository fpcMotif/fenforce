import { describe, expect, test } from 'bun:test';

import { findListedOwnership } from './ownership';

const isListed = (
  target: string,
  stakes: readonly (readonly [string, string, number])[],
) =>
  findListedOwnership(
    new Set(['X']),
    stakes.map(([ownerId, ownedId, percent]) => ({
      ownerId,
      ownedId,
      basisPoints: percent * 100,
    })),
  ).treatedAsListed.has(target);

// https://ofac.treasury.gov/faqs/401
describe('OFAC FAQ 401 worked examples', () => {
  test('X owns 50% of A, and A owns 50% of B: B is blocked', () => {
    expect(
      isListed('B', [
        ['X', 'A', 50],
        ['A', 'B', 50],
      ]),
    ).toBe(true);
  });

  test('two blocked owners with 25% each: C is blocked', () => {
    expect(
      isListed('C', [
        ['X', 'A', 50],
        ['X', 'B', 50],
        ['A', 'C', 25],
        ['B', 'C', 25],
      ]),
    ).toBe(true);
  });

  test('10% direct plus 40% through A: B is blocked', () => {
    expect(
      isListed('B', [
        ['X', 'A', 50],
        ['X', 'B', 10],
        ['A', 'B', 40],
      ]),
    ).toBe(true);
  });

  test('a stake held through an owner that is not blocked does not count', () => {
    expect(
      isListed('C', [
        ['X', 'A', 50],
        ['X', 'B', 25],
        ['A', 'C', 25],
        ['B', 'C', 25],
      ]),
    ).toBe(false);
  });

  test('two owners that are each 25% owned: C is not blocked', () => {
    expect(
      isListed('C', [
        ['X', 'A', 25],
        ['X', 'B', 25],
        ['A', 'C', 50],
        ['B', 'C', 50],
      ]),
    ).toBe(false);
  });
});

test('finishes when companies own each other', () => {
  expect(
    isListed('B', [
      ['A', 'B', 60],
      ['B', 'A', 40],
      ['X', 'A', 10],
    ]),
  ).toBe(false);
});
