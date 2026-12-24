import { describe, expect, test } from 'bun:test';

import { decideHold, withdrawDecision } from './decide-hold';
import {
  buildInput,
  buildSnapshots,
  COMPLIANCE,
  CREDIT_MANAGER,
  FINANCE_DIRECTOR,
  party,
  SELLER,
} from './fixtures';
import { evaluateOrderRisk } from './order-risk';
import type {
  Actor,
  CreditAccount,
  DecisionOutcome,
  HoldKind,
  OrderRiskInput,
} from './types';

const decide = (
  input: OrderRiskInput,
  kind: HoldKind,
  actor: Actor,
  outcome: DecisionOutcome,
  licence?: { reference: string; expiresOn: string },
): OrderRiskInput => {
  const hold = evaluateOrderRisk(input).holds.find(
    (candidate) => candidate.kind === kind,
  );
  const result = decideHold(input, actor, {
    holdKey: hold?.key ?? 'missing',
    outcome,
    reason: 'Checked against the registry extract',
    ...(licence === undefined ? {} : { licence }),
  });

  if (!result.ok) throw new Error(result.refusal);

  return { ...input, decisions: [...input.decisions, result.decision] };
};

const kinds = (input: OrderRiskInput) =>
  evaluateOrderRisk(input).holds.map((hold) => hold.kind);

const account = (overrides: Partial<CreditAccount>): CreditAccount => ({
  currency: 'USD',
  limitMinor: 10_000_000,
  invoices: [],
  openOrders: [],
  ...overrides,
});

const matchInput = buildInput({ parties: [party('Velmarin Ostrava')] });
const overLimitInput = buildInput({
  creditAccount: account({
    openOrders: [{ orderId: 'order-0', unsecuredMinor: 8_500_000 }],
  }),
});

describe('name matches', () => {
  test('a cleared name stays cleared on the next order', () => {
    const cleared = decide(
      matchInput,
      'possible-match',
      COMPLIANCE,
      'different-party',
    );

    expect(evaluateOrderRisk(cleared).status).toBe('clear');
    expect(
      evaluateOrderRisk({
        ...cleared,
        order: { ...cleared.order, id: 'order-2' },
      }).status,
    ).toBe('clear');
  });

  test('a cleared name is held again when the buyer or the list entry changes', () => {
    const cleared = decide(
      matchInput,
      'possible-match',
      COMPLIANCE,
      'different-party',
    );

    expect(
      kinds({
        ...cleared,
        parties: [party('Velmarin Ostrava', { countryCode: 'AE' })],
      }),
    ).toEqual(['possible-match']);
    expect(
      kinds({
        ...cleared,
        snapshots: buildSnapshots().map((snapshot) => ({
          ...snapshot,
          entries: snapshot.entries.map((entry) => ({
            ...entry,
            aliases: [...entry.aliases, 'New alias'],
          })),
        })),
      }),
    ).toEqual(['possible-match']);
  });

  test('nobody can release a confirmed SDN party', () => {
    const confirmed = decide(
      matchInput,
      'possible-match',
      COMPLIANCE,
      'same-party',
    );
    const risk = evaluateOrderRisk(confirmed);

    expect(risk.status).toBe('blocked');

    for (const actor of [COMPLIANCE, FINANCE_DIRECTOR, CREDIT_MANAGER]) {
      expect(
        decideHold(confirmed, actor, {
          holdKey: risk.holds[0]?.key ?? '',
          outcome: 'accepted',
          reason: 'Customer is important',
        }),
      ).toEqual({ ok: false, refusal: 'role-not-allowed' });
    }
  });

  test('undoing a confirmed match needs a second compliance person', () => {
    const confirmed = decide(
      matchInput,
      'possible-match',
      COMPLIANCE,
      'same-party',
    );
    const request = {
      holdKey: confirmed.decisions[0]?.holdKey ?? '',
      reason: 'Wrong entry selected',
      now: '2026-12-24T12:05:00Z',
    };

    expect(withdrawDecision(confirmed.decisions, COMPLIANCE, request)).toEqual({
      ok: false,
      refusal: 'second-person-required',
    });

    const result = withdrawDecision(
      confirmed.decisions,
      { ...COMPLIANCE, id: 'compliance-2' },
      request,
    );

    if (!result.ok) throw new Error(result.refusal);
    expect(
      kinds({
        ...confirmed,
        decisions: [...confirmed.decisions, result.decision],
      }),
    ).toEqual(['possible-match']);
  });

  test('an Entity List party needs a licence, and the hold returns when it expires', () => {
    const confirmed = decide(
      buildInput({ parties: [party('Zhongtaro Precision Microsystems')] }),
      'possible-match',
      COMPLIANCE,
      'same-party',
    );

    expect(() =>
      decide(confirmed, 'listed-party', COMPLIANCE, 'licensed', {
        reference: 'LIC-1',
        expiresOn: '2026-12-01',
      }),
    ).toThrow('valid-licence-required');

    const licensed = decide(confirmed, 'listed-party', COMPLIANCE, 'licensed', {
      reference: 'LIC-1',
      expiresOn: '2026-12-25',
    });

    expect(evaluateOrderRisk(licensed).status).toBe('clear');
    expect(
      kinds({
        ...licensed,
        now: '2026-12-26T00:00:00Z',
        snapshots: buildSnapshots('2026-12-26T00:00:00Z'),
      }),
    ).toEqual(['listed-party']);
  });
});

describe('owners', () => {
  const ownedBy = (name: string, basisPoints: number) =>
    decide(
      buildInput({
        parties: [
          party('Hallbrook Garden Furniture GmbH'),
          party(name, { id: 'owner-1', role: 'owner' }),
        ],
        ownership: [{ ownerId: 'owner-1', ownedId: 'buyer-1', basisPoints }],
      }),
      'possible-match',
      COMPLIANCE,
      'same-party',
    );

  test('a buyer half owned by an SDN party is blocked', () => {
    expect(evaluateOrderRisk(ownedBy('Velmarin Ostrava', 5000))).toMatchObject({
      status: 'blocked',
      holds: [{ kind: 'owned-by-listed-party' }],
    });
  });

  test('a smaller listed owner needs a compliance decision', () => {
    const input = ownedBy('Velmarin Ostrava', 4999);

    expect(kinds(input)).toEqual(['listed-owner']);
    expect(
      evaluateOrderRisk(decide(input, 'listed-owner', COMPLIANCE, 'accepted'))
        .status,
    ).toBe('clear');
  });

  test('an approval given while the Affiliates Rule is suspended lapses when it returns', () => {
    const accepted = decide(
      ownedBy('Zhongtaro Precision Microsystems', 6000),
      'listed-owner',
      COMPLIANCE,
      'accepted',
    );
    const on = (now: string) => ({
      ...accepted,
      now,
      snapshots: buildSnapshots(now),
    });

    expect(evaluateOrderRisk(on('2027-01-09T12:00:00Z')).status).toBe('clear');
    expect(kinds(on('2027-01-10T12:00:00Z'))).toEqual([
      'owned-by-listed-party',
    ]);
  });

  test('refuses ownership data for an owner that would not be screened', () => {
    expect(() =>
      evaluateOrderRisk(
        buildInput({
          ownership: [
            { ownerId: 'unknown', ownedId: 'buyer-1', basisPoints: 100 },
          ],
        }),
      ),
    ).toThrow();
  });
});

describe('credit', () => {
  test('counts accepted orders, so two small orders cannot pass separately', () => {
    expect(
      evaluateOrderRisk(
        buildInput({
          creditAccount: account({
            openOrders: [{ orderId: 'order-0', unsecuredMinor: 8_000_000 }],
          }),
        }),
      ).status,
    ).toBe('clear');
    expect(kinds(overLimitInput)).toEqual(['over-credit-limit']);
  });

  test('a letter of credit reduces what counts against the limit', () => {
    expect(
      evaluateOrderRisk({
        ...overLimitInput,
        order: { ...overLimitInput.order, securedMinor: 1_000_000 },
      }).status,
    ).toBe('clear');
  });

  test('the credit manager releases up to 10% over and the director beyond that', () => {
    const farOver = {
      ...overLimitInput,
      creditAccount: account({
        openOrders: [{ orderId: 'order-0', unsecuredMinor: 9_000_001 }],
      }),
    };

    expect(
      evaluateOrderRisk(
        decide(overLimitInput, 'over-credit-limit', CREDIT_MANAGER, 'accepted'),
      ).status,
    ).toBe('clear');
    expect(() =>
      decide(farOver, 'over-credit-limit', CREDIT_MANAGER, 'accepted'),
    ).toThrow('role-not-allowed');
    expect(
      evaluateOrderRisk(
        decide(farOver, 'over-credit-limit', FINANCE_DIRECTOR, 'accepted'),
      ).status,
    ).toBe('clear');
  });

  test('a credit release ends when the order or the exposure grows', () => {
    const released = decide(
      overLimitInput,
      'over-credit-limit',
      CREDIT_MANAGER,
      'accepted',
    );

    expect(
      kinds({
        ...released,
        order: { ...released.order, amountMinor: 2_000_001 },
      }),
    ).toEqual(['over-credit-limit']);
    expect(
      kinds({
        ...released,
        creditAccount: account({
          openOrders: [{ orderId: 'order-0', unsecuredMinor: 8_500_001 }],
        }),
      }),
    ).toEqual(['over-credit-limit']);
  });

  test('an old unpaid invoice holds an order that is under the limit', () => {
    const overdue = (dueOn: string) =>
      buildInput({
        creditAccount: account({
          invoices: [{ id: 'INV-1', amountMinor: 100, dueOn }],
        }),
      });

    expect(kinds(overdue('2026-12-24'))).toEqual([]);
    expect(
      evaluateOrderRisk(overdue('2026-12-23')).holds[0]?.releasableBy,
    ).toContain('credit-manager');
    expect(
      evaluateOrderRisk(overdue('2026-11-01')).holds[0]?.releasableBy,
    ).toEqual(['finance-director']);
  });

  test('holds when there is no limit or the currencies differ', () => {
    expect(kinds(buildInput({ creditAccount: null }))).toEqual([
      'no-credit-limit',
    ]);
    expect(
      kinds(buildInput({ creditAccount: account({ currency: 'EUR' }) })),
    ).toEqual(['currency-mismatch']);
  });

  test('releasing credit leaves a sanctions hold in place', () => {
    const both = {
      ...overLimitInput,
      parties: [party('Velmarin Ostrava')],
    };

    expect(
      kinds(decide(both, 'over-credit-limit', FINANCE_DIRECTOR, 'accepted')),
    ).toEqual(['possible-match']);
  });
});

describe('who can decide', () => {
  const holdKey = evaluateOrderRisk(overLimitInput).holds[0]?.key ?? '';
  const request = { holdKey, outcome: 'accepted', reason: 'Paid' } as const;

  test.each([
    [
      'an AI agent, whatever its role',
      { ...FINANCE_DIRECTOR, kind: 'agent' } as const,
      'agent-cannot-decide',
    ],
    [
      'the person who raised the order',
      { ...FINANCE_DIRECTOR, id: SELLER.id },
      'own-order',
    ],
    ['another seller', { ...SELLER, id: 'seller-2' }, 'role-not-allowed'],
    ['compliance, on a credit hold', COMPLIANCE, 'role-not-allowed'],
  ])('refuses %s', (_, actor, refusal) => {
    expect(decideHold(overLimitInput, actor, request)).toEqual({
      ok: false,
      refusal,
    } as ReturnType<typeof decideHold>);
  });

  test('refuses an approval made from an out-of-date screen', () => {
    const changed = {
      ...overLimitInput,
      order: { ...overLimitInput.order, amountMinor: 3_000_000 },
    };

    expect(decideHold(changed, FINANCE_DIRECTOR, request)).toEqual({
      ok: false,
      refusal: 'hold-not-found',
    });
  });

  test('a match cleared by a seller does not count on their own order', () => {
    const cleared = decide(
      matchInput,
      'possible-match',
      COMPLIANCE,
      'different-party',
    );

    expect(
      kinds({
        ...cleared,
        order: { ...cleared.order, requestedBy: COMPLIANCE.id },
      }),
    ).toEqual(['possible-match']);
  });
});
