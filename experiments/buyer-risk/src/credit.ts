import type { CreditAccount, Hold, Order, RiskPolicy, Role } from './types';

const DAY_IN_MILLISECONDS = 86_400_000;

const assertMinorAmount = (amountMinor: number): void => {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new Error('Money must be a non-negative whole number of minor units');
  }
};

const sum = (amounts: readonly number[]): number => {
  amounts.forEach(assertMinorAmount);

  const total = amounts.reduce((running, amount) => running + amount, 0);

  assertMinorAmount(total);

  return total;
};

const daysOverdue = (dueOn: string, now: string): number =>
  Math.floor(
    (Date.parse(now.slice(0, 10)) - Date.parse(dueOn)) / DAY_IN_MILLISECONDS,
  );

export const evaluateCredit = (
  order: Order,
  account: CreditAccount | null,
  policy: RiskPolicy,
  now: string,
): { holds: readonly Hold[]; exposureMinor: number | null } => {
  assertMinorAmount(order.amountMinor);
  assertMinorAmount(order.securedMinor);

  if (order.securedMinor > order.amountMinor) {
    throw new Error('Secured amount cannot exceed the order amount');
  }

  const unsecuredMinor = order.amountMinor - order.securedMinor;
  const baseHold = { partyId: null, source: null, score: null };

  if (account === null) {
    return {
      exposureMinor: null,
      holds:
        unsecuredMinor === 0
          ? []
          : [
              {
                ...baseHold,
                key: JSON.stringify([
                  'no-credit-limit',
                  order.id,
                  order.currency,
                  unsecuredMinor,
                ]),
                kind: 'no-credit-limit',
                summary: 'The buyer has no approved credit limit.',
                exposureMinor: unsecuredMinor,
                releasableBy: ['finance-director'],
                outcomes: ['accepted'],
              },
            ],
    };
  }

  if (account.currency !== order.currency) {
    return {
      exposureMinor: null,
      holds: [
        {
          ...baseHold,
          key: JSON.stringify([
            'currency-mismatch',
            order.id,
            order.currency,
            account.currency,
          ]),
          kind: 'currency-mismatch',
          summary: `The order is in ${order.currency} but the limit is in ${account.currency}. Convert it before checking credit.`,
          exposureMinor: null,
          releasableBy: [],
          outcomes: [],
        },
      ],
    };
  }

  const exposureMinor = sum([
    ...account.invoices.map((invoice) => invoice.amountMinor),
    ...account.openOrders
      .filter((openOrder) => openOrder.orderId !== order.id)
      .map((openOrder) => openOrder.unsecuredMinor),
    unsecuredMinor,
  ]);
  const holds: Hold[] = [];

  assertMinorAmount(account.limitMinor);

  if (unsecuredMinor > 0 && exposureMinor > account.limitMinor) {
    const isWithinManagerAuthority =
      (exposureMinor - account.limitMinor) * 10_000 <=
      account.limitMinor * policy.creditManagerOverLimitBasisPoints;
    const releasableBy: readonly Role[] = isWithinManagerAuthority
      ? ['credit-manager', 'finance-director']
      : ['finance-director'];

    holds.push({
      ...baseHold,
      key: JSON.stringify([
        'over-credit-limit',
        order.id,
        order.currency,
        unsecuredMinor,
        account.limitMinor,
      ]),
      kind: 'over-credit-limit',
      summary: 'This order takes the buyer over its credit limit.',
      exposureMinor,
      releasableBy,
      outcomes: ['accepted'],
    });
  }

  const overdueInvoices = account.invoices
    .map((invoice) => ({ ...invoice, days: daysOverdue(invoice.dueOn, now) }))
    .filter(
      (invoice) =>
        invoice.amountMinor > 0 && invoice.days > policy.overdueGraceDays,
    )
    .sort((left, right) => right.days - left.days);
  const [oldest] = overdueInvoices;

  if (oldest !== undefined) {
    const needsDirector = oldest.days > policy.overdueDirectorDays;

    holds.push({
      ...baseHold,
      key: JSON.stringify([
        'invoice-overdue',
        order.id,
        order.amountMinor,
        needsDirector,
        overdueInvoices.map((invoice) => invoice.id).sort(),
      ]),
      kind: 'invoice-overdue',
      summary: `Invoice ${oldest.id} is ${oldest.days} days overdue.`,
      exposureMinor,
      releasableBy: needsDirector
        ? ['finance-director']
        : ['credit-manager', 'finance-director'],
      outcomes: ['accepted'],
    });
  }

  return { holds, exposureMinor };
};
