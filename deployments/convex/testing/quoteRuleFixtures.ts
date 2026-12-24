import type { RulePack } from '../convex/recordRules';

export type FixtureQuote = {
  status: 'draft' | 'sent';
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  deliveryTerm: string;
  deliveryPlace: string;
};

export type FixtureFacts = { minimumPriceCents: number };

export type FixtureFollowUp = { type: 'createTask'; title: string };

type FixturePack = RulePack<FixtureQuote, FixtureFacts, FixtureFollowUp>;

// Every rule and number here is invented for tests.
export const quoteBasicsPack: FixturePack = {
  name: 'quote-basics',
  rules: [
    {
      kind: 'setFields',
      name: 'quote-total',
      description: 'Total is quantity times unit price.',
      on: ['create', 'update'],
      fields: ['quantity', 'unitPriceCents'],
      sets: ['totalCents'],
      run: ({ record }) => ({
        totalCents: record.quantity * record.unitPriceCents,
      }),
    },
    {
      kind: 'check',
      name: 'sent-quote-kept',
      description: 'A sent quote cannot be deleted.',
      on: ['delete'],
      run: ({ record }) =>
        record.status === 'sent'
          ? { message: 'A sent quote cannot be deleted.' }
          : null,
    },
  ],
};

export const tradeTermsPack: FixturePack = {
  name: 'trade-terms',
  dependsOn: ['quote-basics'],
  rules: [
    {
      kind: 'check',
      name: 'delivery-place-named',
      description: 'A quote needs a named place for its delivery term.',
      on: ['create', 'update'],
      fields: ['deliveryTerm', 'deliveryPlace'],
      run: ({ record }) =>
        record.deliveryPlace.trim() === ''
          ? {
              field: 'deliveryPlace',
              message: `Name the place for ${record.deliveryTerm}.`,
            }
          : null,
    },
    {
      kind: 'check',
      name: 'minimum-price',
      description: 'Unit price cannot go below the minimum price.',
      on: ['create', 'update'],
      fields: ['unitPriceCents'],
      bypassPermission: 'price-exception',
      run: ({ facts, record }) =>
        record.unitPriceCents < facts.minimumPriceCents
          ? {
              field: 'unitPriceCents',
              message: `Price is below ${facts.minimumPriceCents} cents.`,
            }
          : null,
    },
    {
      kind: 'followUp',
      name: 'chase-sent-quote',
      description: 'Sending a quote creates a task to follow it up.',
      on: ['update'],
      fields: ['status'],
      when: ({ record }) => record.status === 'sent',
      run: ({ id }) => [{ type: 'createTask', title: `Follow up ${id}` }],
    },
  ],
};

export const draftQuote: FixtureQuote = {
  status: 'draft',
  quantity: 10,
  unitPriceCents: 500,
  totalCents: 5000,
  deliveryTerm: 'FOB',
  deliveryPlace: 'Ningbo',
};
