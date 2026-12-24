import { describe, expect, it } from 'vitest';

import { orderFor, quoteTerms, QUOTE_NOW } from '../testing/quoteFixtures';
import { findUnsupportedFacts, questionsForBuyer } from './quoteInquiry';
import { priceQuote } from './quotePricing';
import { compareOrder } from './quoteReply';

const MESSAGE = `Dear sales,
we need 5,000 pcs of the desk lamp,
CIF Hamburg please. Best price?`;

describe('inquiry facts', () => {
  it('accepts the buyer’s words across line breaks and letter case', () => {
    expect(
      findUnsupportedFacts(MESSAGE, [
        {
          field: 'namedPlace',
          value: 'Hamburg',
          excerpt: 'desk lamp, cif hamburg',
        },
        { field: 'currency', value: 'USD', excerpt: null },
      ]),
    ).toEqual([]);
  });

  it('refuses a detail the buyer never wrote', () => {
    const invented = {
      field: 'certificates' as const,
      value: 'CE',
      excerpt: 'CE certificate required',
    };

    expect(findUnsupportedFacts(MESSAGE, [invented])).toEqual([invented]);
  });

  it('asks only for what is still unknown', () => {
    const questions = questionsForBuyer([
      { field: 'product', value: 'Desk lamp', excerpt: 'desk lamp' },
      { field: 'quantity', value: '5000', excerpt: '5,000 pcs' },
      { field: 'incoterm', value: 'CIF', excerpt: 'CIF Hamburg' },
      { field: 'namedPlace', value: 'Hamburg', excerpt: 'CIF Hamburg' },
    ]);

    expect(questions.map(({ field }) => field)).toEqual([
      'currency',
      'neededBy',
    ]);
  });
});

describe('purchase order against quote', () => {
  const terms = quoteTerms();
  const { pricing } = priceQuote(terms, QUOTE_NOW);
  if (pricing === null) throw new Error('Expected a priced quote');
  const order = orderFor(terms, pricing);

  it('treats different spelling of the same terms as a match', () => {
    expect(
      compareOrder(terms, pricing, {
        ...order,
        namedPlace: '  ningbo  WAREHOUSE',
        total: '10496',
        lines: [{ ...order.lines[0], sku: 'lamp-01', unitPrice: '2.09920' }],
      }),
    ).toEqual([]);
  });

  it('lists every changed term', () => {
    const differences = compareOrder(terms, pricing, {
      ...order,
      paymentTerms: 'Net 60',
      total: '10000.00',
      lines: [
        { ...order.lines[0], unitPrice: '2.00' },
        { sku: 'EXTRA', quantity: '1', unitPrice: '1' },
      ],
    });

    expect(differences.map(({ path }) => path)).toEqual([
      'paymentTerms',
      'lines.LAMP-01.unitPrice',
      'lines.EXTRA',
      'total',
    ]);
  });

  it('reports a dropped line', () => {
    expect(compareOrder(terms, pricing, { ...order, lines: [] })).toEqual([
      { path: 'lines.LAMP-01', quoted: '5000', ordered: '' },
    ]);
  });
});
