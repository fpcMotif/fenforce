import { describe, expect, test } from 'bun:test';

import {
  acceptListUpdate,
  parseConsolidatedScreeningList,
} from './consolidated-screening-list';
import { buildInput, buildSnapshots, party } from './fixtures';
import { evaluateOrderRisk } from './order-risk';

const evaluateBuyer = (name: string, latinName?: string) =>
  evaluateOrderRisk(
    buildInput({
      parties: [party(name, latinName === undefined ? {} : { latinName })],
    }),
  );

describe('name screening', () => {
  test.each([
    'Velmarin Ostrava Shipping LLC',
    'VELMARIN OSTRAVA SHIPPING',
    'Ostrava Velmarin Shipping Co., Ltd.',
    'Vélmarin Ostrava Shipping L.L.C.',
    'Velmaryn Ostrova Shipping',
    'VelmarinOstrava Shipping',
    'Velmarin Ostrava',
    'Velmarin Ostrava General Trading FZE',
    'V.O.S. Maritime',
  ])('holds the spelling variant %s', (name) => {
    const risk = evaluateBuyer(name);

    expect(risk.status).toBe('held');
    expect(risk.holds.map((hold) => hold.kind)).toEqual(['possible-match']);
  });

  test.each([
    'Hallbrook Garden Furniture GmbH',
    'Ostrava Steel Works',
    'International Shipping Services LLC',
    'General Trading Company',
    'Precision Garden Tools',
  ])('clears the unrelated name %s', (name) => {
    expect(evaluateBuyer(name).status).toBe('clear');
  });

  test('asks for a Latin name instead of clearing one it cannot read', () => {
    expect(evaluateBuyer('Велмарин').holds[0]?.kind).toBe('name-unreadable');
    expect(evaluateBuyer('Велмарин', 'Velmarin Ostrava').holds[0]?.kind).toBe(
      'possible-match',
    );
  });

  test('screens every party on the order, not only the buyer', () => {
    const risk = evaluateOrderRisk(
      buildInput({
        parties: [
          party('Hallbrook Garden Furniture GmbH'),
          party('Mikhal Dravenko', { id: 'end-user-1', role: 'end-user' }),
        ],
      }),
    );

    expect(risk.holds.map((hold) => hold.partyId)).toEqual(['end-user-1']);
  });
});

describe('list freshness', () => {
  test('holds every order when a list is stale or its date is unreadable', () => {
    for (const fetchedAt of ['2026-12-20T10:00:00Z', 'not a date']) {
      const risk = evaluateOrderRisk(
        buildInput({ snapshots: buildSnapshots(fetchedAt) }),
      );

      expect(risk.status).toBe('held');
      expect(risk.holds.every((hold) => hold.kind === 'list-stale')).toBe(true);
    }
  });

  test('holds the order when a required list is absent', () => {
    const risk = evaluateOrderRisk(
      buildInput({ snapshots: buildSnapshots().slice(1) }),
    );

    expect(risk.holds).toMatchObject([{ kind: 'list-missing', source: 'SDN' }]);
  });

  test('keeps the previous list when an update has lost many entries', () => {
    const entry = buildSnapshots()[0]?.entries[0];

    if (entry === undefined) throw new Error('Fixture has no entry');

    const build = (count: number, fetchedAt: string) => ({
      source: 'SDN',
      fetchedAt,
      entries: Array.from({ length: count }, (_, index) => ({
        ...entry,
        id: String(index),
      })),
    });
    const previous = build(100, '2026-12-23T00:00:00Z');

    expect(
      acceptListUpdate([previous], [build(50, '2026-12-24T00:00:00Z')]),
    ).toEqual([previous]);
    expect(
      acceptListUpdate([previous], [build(95, '2026-12-24T00:00:00Z')])[0]
        ?.entries,
    ).toHaveLength(95);
  });
});

describe('Consolidated Screening List file', () => {
  const result = {
    id: 'abc',
    name: 'Velmarin Ostrava Shipping LLC',
    source: 'Specially Designated Nationals (SDN) - Treasury Department',
    alt_names: ['VOS Maritime'],
    addresses: [{ country: 'AE' }],
    source_list_url: 'https://example.com/list',
  };

  test('groups entries by the list code', () => {
    expect(
      parseConsolidatedScreeningList(
        { results: [result] },
        '2026-12-24T10:00:00Z',
      ),
    ).toMatchObject([
      {
        source: 'SDN',
        entries: [
          { id: 'abc', aliases: ['VOS Maritime'], countryCodes: ['AE'] },
        ],
      },
    ]);
  });

  test('rejects a file with an unreadable entry or no entries', () => {
    expect(() =>
      parseConsolidatedScreeningList(
        { results: [result, { ...result, name: null }] },
        '',
      ),
    ).toThrow();
    expect(() => parseConsolidatedScreeningList({ results: [] }, '')).toThrow();
  });
});
