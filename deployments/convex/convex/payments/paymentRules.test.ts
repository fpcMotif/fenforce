import { describe, expect, it } from 'vitest';

import {
  LETTER_OF_CREDIT,
  orderTerms,
  paidAt,
  SIGNED,
} from '../../testing/paymentFixtures';
import type { OrderTerms, PaymentTerm } from './contract';
import { convertMinor, parseRate } from './money';
import { orderPosition } from './orderPosition';
import { requirePaymentTerms, splitTotal } from './paymentTerms';
import { isSameCompanyName, matchReceiptToOrder } from './receiptMatching';

const codesOf = ({ actions }: ReturnType<typeof orderPosition>) =>
  actions.map(({ code }) => code);

describe('deposit and balance', () => {
  const order = orderTerms('depositThenBalanceBeforeDocuments');

  it('keeps production closed until the whole deposit has arrived', () => {
    const almost = orderPosition(
      order,
      [paidAt('7.1', 2_999_999)],
      '2026-01-08',
    );
    const full = orderPosition(order, [paidAt('7.1', 3_000_000)], '2026-01-08');

    expect(almost.gates.startProduction).toEqual([
      { reason: 'PAYMENT_MISSING', stageName: 'Deposit', outstandingMinor: 1 },
    ]);
    expect(full.gates.startProduction).toEqual([]);
    expect(codesOf(full)).toEqual(['CLEARED_TO_PROCEED']);
  });

  it('keeps every gate closed before the contract is signed', () => {
    const unsigned = orderPosition(
      { ...order, milestones: { ...SIGNED, contractSigned: null } },
      [paidAt('7.1', 10_000_000)],
      '2026-01-08',
    );

    expect(unsigned.gates.startProduction).toEqual([
      { reason: 'CONTRACT_NOT_SIGNED' },
    ]);
    expect(codesOf(unsigned)).toEqual(['GET_CONTRACT_SIGNED']);
  });

  it('dates the balance from the actual shipment and holds the bill of lading', () => {
    const beforeShipment = orderPosition(
      order,
      [paidAt('7.1', 3_000_000)],
      '2026-03-01',
    );
    const afterShipment = orderPosition(
      { ...order, milestones: { ...SIGNED, shipped: '2026-03-04' } },
      [paidAt('7.1', 3_000_000)],
      '2026-03-05',
    );

    expect(beforeShipment.stages[1]).toMatchObject({
      dueDate: null,
      state: 'waitingForMilestone',
    });
    expect(afterShipment.stages[1]).toMatchObject({
      dueDate: '2026-03-11',
      state: 'dueSoon',
    });
    expect(afterShipment.gates.shipGoods).toEqual([]);
    expect(afterShipment.gates.releaseDocuments).toEqual([
      {
        reason: 'PAYMENT_MISSING',
        stageName: 'Balance',
        outstandingMinor: 7_000_000,
      },
    ]);
  });

  it('keeps later gates closed when the deposit check was overridden earlier', () => {
    const started = orderPosition(
      { ...order, milestones: { ...SIGNED, productionStarted: '2026-01-06' } },
      [],
      '2026-01-07',
    );

    expect(started.nextGate).toBe('shipGoods');
    expect(started.gates.shipGoods).toHaveLength(1);
  });

  it('asks for the balance before shipment when the terms say so', () => {
    const ready = orderPosition(
      orderTerms('depositThenBalanceBeforeShipment', {
        milestones: { ...SIGNED, goodsReady: '2026-02-20' },
      }),
      [paidAt('7.1', 3_000_000)],
      '2026-02-21',
    );

    expect(ready.gates.shipGoods).toHaveLength(1);
    expect(ready.stages[1]?.dueDate).toBe('2026-02-27');
  });
});

describe('overdue payments', () => {
  it.each([
    ['2026-01-12', null],
    ['2026-01-13', 'remind'],
    ['2026-01-19', 'remind'],
    ['2026-01-20', 'escalate'],
    ['2026-02-11', 'escalate'],
    ['2026-02-12', 'stopNewOrders'],
  ])('on %s the follow-up level is %s', (asOfDate, level) => {
    const { actions } = orderPosition(
      orderTerms('depositThenBalanceBeforeDocuments'),
      [],
      asOfDate,
    );
    const chase = actions.find(({ code }) => code === 'CHASE_OVERDUE_PAYMENT');

    expect(chase === undefined ? null : chase).toEqual(
      level === null ? null : expect.objectContaining({ level }),
    );
  });

  it('never blocks release on open account but still reports the late payment', () => {
    const position = orderPosition(
      orderTerms('openAccount60Days', {
        milestones: { ...SIGNED, shipped: '2026-03-01' },
      }),
      [],
      '2026-05-01',
    );

    expect(position.gates.releaseDocuments).toEqual([]);
    expect(position.overdueMinor).toBe(10_000_000);
    expect(position.stages[0]?.daysOverdue).toBe(1);
  });
});

describe('letters of credit', () => {
  const withCredit = (
    changes: Partial<typeof LETTER_OF_CREDIT>,
    orderChanges: Partial<OrderTerms> = {},
  ) =>
    orderTerms('letterOfCreditAtSight', {
      letterOfCredit: { ...LETTER_OF_CREDIT, ...changes },
      ...orderChanges,
    });

  it('needs a usable credit, not cash, before production', () => {
    const missing = orderPosition(
      orderTerms('letterOfCreditAtSight'),
      [],
      '2026-01-10',
    );
    const usable = orderPosition(withCredit({}), [], '2026-01-10');

    expect(codesOf(missing)).toEqual(['OBTAIN_LETTER_OF_CREDIT']);
    expect(usable.gates.startProduction).toEqual([]);
    expect(usable.gates.shipGoods).toEqual([]);
  });

  it.each([
    [{ currency: 'EUR' as const }, 'WRONG_CURRENCY'],
    [{ amountMinor: 9_999_999 }, 'AMOUNT_TOO_LOW'],
    [{ latestShipmentDate: '2026-02-28' }, 'SHIPMENT_DATE_TOO_EARLY'],
    [
      { latestShipmentDate: '2026-03-02', expiryDate: '2026-03-05' },
      'TOO_LITTLE_TIME_FOR_DOCUMENTS',
    ],
    [{ presentationDays: 5 }, 'TOO_LITTLE_TIME_FOR_DOCUMENTS'],
  ])('asks for an amendment when the credit has %o', (changes, issue) => {
    const position = orderPosition(withCredit(changes), [], '2026-01-10');

    expect(position.letterOfCreditIssues).toEqual([issue]);
    expect(codesOf(position)).toContain('AMEND_LETTER_OF_CREDIT');
    expect(position.gates.startProduction).toHaveLength(1);
  });

  it('accepts a lower amount only inside the stated tolerance', () => {
    const issuesFor = (toleranceBasisPoints: number) =>
      orderPosition(
        withCredit({ amountMinor: 9_523_810, toleranceBasisPoints }),
        [],
        '2026-01-10',
      ).letterOfCreditIssues;

    expect(issuesFor(500)).toEqual([]);
    expect(issuesFor(400)).toEqual(['AMOUNT_TOO_LOW']);
  });

  it('stops shipment after the last shipment date', () => {
    expect(
      orderPosition(withCredit({}), [], '2026-03-10').gates.shipGoods,
    ).toEqual([]);
    expect(
      orderPosition(withCredit({}), [], '2026-03-11').letterOfCreditIssues,
    ).toEqual(['SHIPMENT_DATE_PASSED']);
  });

  it('uses the earlier of 21 days after shipment and expiry as the bank deadline', () => {
    const deadlineFor = (shipped: string) =>
      orderPosition(
        withCredit({}, { milestones: { ...SIGNED, shipped } }),
        [],
        shipped,
      ).actions.find(({ code }) => code === 'PRESENT_DOCUMENTS_TO_BANK');

    expect(deadlineFor('2026-03-01')).toMatchObject({ deadline: '2026-03-22' });
    expect(deadlineFor('2026-03-10')).toMatchObject({ deadline: '2026-03-31' });
  });

  it('keeps documents away from the buyer until the bank pays', () => {
    const shipped = withCredit(
      {},
      { milestones: { ...SIGNED, shipped: '2026-03-01' } },
    );

    expect(
      orderPosition(shipped, [], '2026-03-02').gates.releaseDocuments,
    ).toMatchObject([{ reason: 'PAYMENT_MISSING' }]);
    expect(
      orderPosition(shipped, [paidAt('7.1', 10_000_000)], '2026-03-20').gates
        .releaseDocuments,
    ).toEqual([]);
  });

  it('flags late documents, which lose the bank promise', () => {
    const position = orderPosition(
      withCredit({}, { milestones: { ...SIGNED, shipped: '2026-03-01' } }),
      [],
      '2026-03-23',
    );

    expect(position.letterOfCreditIssues).toEqual(['PRESENTED_LATE']);
    expect(codesOf(position)).toEqual(['ASK_BUYER_TO_ACCEPT_LATE_DOCUMENTS']);
  });

  it('checks the credit against its own share when there is also a deposit', () => {
    const position = orderPosition(
      orderTerms('depositThenLetterOfCredit', {
        letterOfCredit: { ...LETTER_OF_CREDIT, amountMinor: 8_000_000 },
      }),
      [paidAt('7.1', 2_000_000)],
      '2026-01-10',
    );

    expect(position.gates.startProduction).toEqual([]);
  });
});

describe('exchange rates', () => {
  it('shows what the rate change since signing cost on each receipt', () => {
    const { exchangeResultBookMinor } = orderPosition(
      orderTerms('depositThenBalanceBeforeDocuments'),
      [paidAt('7.1', 3_000_000), paidAt('7.25', 7_000_000)],
      '2026-03-10',
    );

    expect(exchangeResultBookMinor).toBe(-300_000 + 350_000);
  });

  it('respects currencies with no cents and with three decimals', () => {
    expect(convertMinor(1_000_000, 'JPY', 'CNY', parseRate('0.0475'))).toBe(
      4_750_000,
    );
    expect(convertMinor(1_000, 'KWD', 'USD', parseRate('3.25'))).toBe(325);
    expect(convertMinor(100_000, 'USD', 'VND', parseRate('26000'))).toBe(
      26_000_000,
    );
  });

  it.each(['0', '', '-7.1', '7,1', '7.123456789', 'abc'])(
    'rejects the rate "%s"',
    (rate) => {
      expect(() => parseRate(rate)).toThrow('INVALID_EXCHANGE_RATE');
    },
  );
});

describe('matching bank transfers', () => {
  const candidate = {
    reference: 'PI-10',
    expectedPayers: ['Harbor & Field Co., Ltd.'],
    currency: 'USD' as const,
    position: orderPosition(
      orderTerms('depositThenBalanceBeforeDocuments'),
      [],
      '2026-01-08',
    ),
  };
  const receipt = {
    currency: 'USD' as const,
    availableMinor: 3_000_000,
    payerName: 'HARBOR & FIELD CO LTD',
    paymentNote: '',
  };

  it('recognises a deposit that lost money to bank charges', () => {
    expect(
      matchReceiptToOrder({ ...receipt, availableMinor: 2_997_500 }, candidate),
    ).toMatchObject({
      strength: 'strong',
      reasons: ['AMOUNT_SHORT_BY_BANK_CHARGES', 'PAYER_EXPECTED'],
      suggestedBankChargesMinor: 2_500,
    });
  });

  it('does not mistake order PI-101 for PI-10', () => {
    const matchNote = (paymentNote: string) =>
      matchReceiptToOrder(
        { ...receipt, payerName: 'Someone Else', paymentNote },
        candidate,
      );

    expect(matchNote('deposit pi 10')?.reasons).toContain('REFERENCE_FOUND');
    expect(matchNote('deposit PI-101')).toBeNull();
  });

  it('never suggests an order from the amount alone', () => {
    expect(
      matchReceiptToOrder({ ...receipt, payerName: 'Someone Else' }, candidate),
    ).toBeNull();
  });

  it('ignores legal endings but not the company name itself', () => {
    expect(isSameCompanyName('ACME PTY. LTD.', 'Acme Limited')).toBe(true);
    expect(isSameCompanyName('Acme Trading Ltd', 'Acme Ltd')).toBe(false);
    expect(isSameCompanyName('义乌远航贸易', '宁波远航贸易')).toBe(false);
  });
});

describe('any order', () => {
  // A small seeded generator keeps a failing case repeatable.
  const randomFrom = (seed: number) => {
    let state = seed;

    return (maximum: number) => {
      state = (state * 48_271) % 2_147_483_647;

      return state % maximum;
    };
  };

  const randomTerms = (random: (maximum: number) => number): PaymentTerm[] => {
    const cuts = [random(9_998) + 1, random(9_998) + 1, 10_000].sort(
      (first, second) => first - second,
    );
    const gates = ['startProduction', 'shipGoods', 'releaseDocuments'] as const;

    return cuts
      .map((cut, index) => cut - (cuts[index - 1] ?? 0))
      .filter((shareBasisPoints) => shareBasisPoints > 0)
      .map((shareBasisPoints, index) => ({
        name: `Part ${index + 1}`,
        method: 'bankTransfer',
        shareBasisPoints,
        dueAfter: 'contractSigned',
        dueInDays: random(90),
        requiredBefore: gates[index] ?? null,
      }));
  };

  it('never loses a cent and never opens a gate without its money', () => {
    const random = randomFrom(20_261_224);

    for (let round = 0; round < 5_000; round += 1) {
      const paymentTerms = requirePaymentTerms(randomTerms(random));
      const totalMinor = random(1_000_000_000) + 1;
      const receivedMinor = random(totalMinor + 1);
      const amounts = splitTotal(totalMinor, paymentTerms);
      const { stages, gates, outstandingMinor } = orderPosition(
        orderTerms('openAccount60Days', { totalMinor, paymentTerms }),
        receivedMinor === 0 ? [] : [paidAt('7.1', receivedMinor)],
        '2026-02-01',
      );
      const totalOf = (key: 'amountMinor' | 'outstandingMinor') =>
        stages.reduce((total, stage) => total + stage[key], 0);

      expect(amounts.every((amount) => amount >= 0)).toBe(true);
      expect(totalOf('amountMinor')).toBe(totalMinor);
      expect(totalOf('outstandingMinor')).toBe(outstandingMinor);
      expect(gates.startProduction.length === 0).toBe(
        receivedMinor >= (amounts[0] ?? 0),
      );
      expect(gates.releaseDocuments.length === 0).toBe(
        receivedMinor === totalMinor,
      );
    }
  });
});
