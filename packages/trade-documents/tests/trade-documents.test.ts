import { describe, expect, test } from 'bun:test';

import {
  checkDocuments,
  checkRequestJsonSchema,
  generateDocuments,
  renderDocument,
  shipmentJsonSchema,
  type ShipmentInput,
  type TradeDocument,
} from '../index';
import {
  createDocumentSets,
  editDocument,
  type DocumentSet,
} from './fixtures/document-sets';
import {
  checkSet,
  findFalseAlarms,
  measureWrongValues,
} from './fixtures/measure';
import { AIR_SHIPMENT, SEA_SHIPMENT } from './fixtures/shipments';

const documentOf = (
  documents: TradeDocument[],
  kind: TradeDocument['kind'],
) => {
  const document = documents.find((candidate) => candidate.kind === kind);
  if (document === undefined) throw new Error(`No ${kind}`);
  return document;
};

const [sea, air] = createDocumentSets() as [DocumentSet, DocumentSet];
const messagesOf = (documentSet: DocumentSet) =>
  checkSet(documentSet).findings.map(({ message }) => message);

describe('generating documents', () => {
  test('works out every total from the shipment', () => {
    const { documents, report } = generateDocuments(SEA_SHIPMENT);
    const invoice = documentOf(documents, 'commercialInvoice');
    const packingList = documentOf(documents, 'packingList');
    // By hand: 7200 × 1.235 = 8892.00 and 10000 × 0.87 = 8700.00.
    expect(invoice.lines.map(({ amount }) => amount)).toEqual([
      '8892.00',
      '8700.00',
    ]);
    expect(invoice.totalAmount).toBe('17592.00');
    // By hand: 150 × 15.6 + 100 × 4.2, 150 × 17.1 + 100 × 5.35, and 11.5128 + 5.376 m³.
    expect(packingList.packageCount).toBe(250);
    expect(packingList.netWeightKg).toBe('2760');
    expect(packingList.grossWeightKg).toBe('3100');
    expect(packingList.volumeCbm).toBe('16.889');
    expect(report.status).toBe('consistent');
  });

  test('takes freight and insurance off a CIF price for the origin certificate', () => {
    const { documents } = generateDocuments(SEA_SHIPMENT);
    expect(documentOf(documents, 'certificateOfOrigin').fobAmount).toBe(
      '15645.60',
    );
  });

  test('gives the declaration ten digits and the other papers six', () => {
    const { documents } = generateDocuments(SEA_SHIPMENT);
    const codes = (kind: TradeDocument['kind']) =>
      documentOf(documents, kind).lines.map(({ hsCode }) => hsCode);
    expect(codes('customsDeclaration')).toEqual(['6911101900', '8539520000']);
    expect(codes('certificateOfOrigin')).toEqual(['691110', '853952']);
  });

  test('declares FCA air freight under the FOB code the Chinese form uses', () => {
    const { documents } = generateDocuments(AIR_SHIPMENT);
    expect(documentOf(documents, 'commercialInvoice').incotermCode).toBe('FCA');
    expect(documentOf(documents, 'customsDeclaration').incotermCode).toBe(
      'FOB',
    );
  });

  test('declares a parcel lighter than one kilogram to two decimals', () => {
    const { documents } = generateDocuments({
      ...AIR_SHIPMENT,
      lines: AIR_SHIPMENT.lines
        .slice(0, 1)
        .map((line) => ({ ...line, quantity: '1' })),
      packages: AIR_SHIPMENT.packages.map((group) => ({
        ...group,
        count: 1,
        contents: [
          { itemCode: 'SENSOR-A', quantity: '1', netWeightKg: '0.183' },
        ],
        grossWeightKg: '0.257',
      })),
    });
    const declaration = documentOf(documents, 'customsDeclaration');
    expect(declaration.netWeightKg).toBe('0.18');
    expect(declaration.grossWeightKg).toBe('0.26');
  });

  test('rounds to the currency, so yen amounts have no decimals', () => {
    const { documents } = generateDocuments({
      ...AIR_SHIPMENT,
      currency: 'JPY',
    });
    expect(
      documentOf(documents, 'commercialInvoice').lines.map(
        ({ amount }) => amount,
      ),
    ).toEqual(['4260', '315']);
  });

  test('blocks the set when the cartons do not hold what was sold', () => {
    const shortPacked: ShipmentInput = {
      ...SEA_SHIPMENT,
      packages: SEA_SHIPMENT.packages.map((group, index) =>
        index === 0 ? { ...group, count: 149 } : group,
      ),
    };
    const { documents, report } = generateDocuments(shortPacked);
    expect(report.status).toBe('blocked');
    expect(report.findings.map(({ message }) => message)).toContain(
      'Quantity for item MUG-350 differs: commercial invoice says 7200; packing list says 7152; customs declaration says 7200; certificate of origin says 7200.',
    );
    expect(
      renderDocument(documentOf(documents, 'packingList'), report),
    ).toContain('Do not send');
  });

  test('never prints a declaration or origin certificate as if it were issued', () => {
    const { documents, report } = generateDocuments(SEA_SHIPMENT);
    expect(
      renderDocument(documentOf(documents, 'customsDeclaration'), report),
    ).toContain('not a filed declaration');
    expect(
      renderDocument(documentOf(documents, 'certificateOfOrigin'), report),
    ).toContain('not a certificate until');
  });

  test('prints text from a buyer as text, not as markup', () => {
    const { documents, report } = generateDocuments({
      ...SEA_SHIPMENT,
      shippingMarks: '<img src=x onerror=alert(1)>',
    });
    const html = renderDocument(documentOf(documents, 'packingList'), report);
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});

describe('checking documents', () => {
  test('names the paper that disagrees with the others', () => {
    const [finding] = checkSet(
      editDocument(sea, 'billOfLading', () => ({ packageCount: 249 })),
    ).findings;
    expect(finding?.ruleId).toBe('package-count');
    expect(finding?.likelyWrong).toBe('billOfLading');
  });

  test('does not guess a culprit when only two papers disagree', () => {
    const { documents } = generateDocuments(SEA_SHIPMENT);
    const report = checkDocuments({
      documents: [
        documentOf(documents, 'commercialInvoice'),
        {
          ...documentOf(documents, 'packingList'),
          vesselOrFlight: 'OTHER SHIP V.1',
        },
      ],
    });
    expect(report.findings).toHaveLength(1);
    expect(report.findings[0]?.likelyWrong).toBeUndefined();
  });

  test('compares a broker declaration that merged lines by tariff code', () => {
    const withoutItemCodes = (quantity: string) =>
      editDocument(sea, 'customsDeclaration', ({ lines }) => ({
        lines: lines.map(({ itemCode: _itemCode, ...line }, index) =>
          index === 0 ? { ...line, quantity, unitPrice: undefined } : line,
        ),
      }));
    expect(messagesOf(withoutItemCodes('7100'))).toContain(
      'Quantity for HS 691110 differs: commercial invoice says 7200; customs declaration says 7100; certificate of origin says 7200.',
    );
  });

  test('holds the declaration to all ten digits used on earlier shipments', () => {
    const changed = editDocument(sea, 'customsDeclaration', ({ lines }) => ({
      lines: lines.map((line, index) =>
        index === 0 ? { ...line, hsCode: '6911109000' } : line,
      ),
    }));
    expect(checkSet(changed).findings.map(({ ruleId }) => ruleId)).toEqual([
      'hs-code-history',
    ]);
  });

  test('warns when goods leaving in 2028 still use HS 2022 codes', () => {
    const { report } = generateDocuments({
      ...AIR_SHIPMENT,
      invoiceDate: '2027-12-20',
      departureDate: '2028-01-01',
    });
    expect(report.status).toBe('review');
    expect(new Set(report.findings.map(({ ruleId }) => ruleId))).toEqual(
      new Set(['hs-edition']),
    );
  });

  test('demands an FOB value when origin rests on regional value content', () => {
    const withoutFob = editDocument(sea, 'certificateOfOrigin', () => ({
      fobAmount: undefined,
    }));
    expect(checkSet(withoutFob).findings.map(({ ruleId }) => ruleId)).toEqual([
      'origin-certificate',
    ]);
  });

  test.each([
    ['17591.99', 0, 'blocked'],
    ['17592.00', 0, 'consistent'],
    ['16000.00', 10, 'consistent'],
    ['15992.72', 10, 'blocked'],
  ])(
    'allows a credit of %s with %i%% tolerance: %s',
    (amount, amountTolerancePercent, status) => {
      if (sea.letterOfCredit === undefined) throw new Error('No credit');
      expect(
        checkSet({
          ...sea,
          letterOfCredit: {
            ...sea.letterOfCredit,
            amount,
            amountTolerancePercent,
          },
        }).status,
      ).toBe(status as 'blocked' | 'consistent');
    },
  );

  test('reports a missed shipment deadline once, naming every paper', () => {
    const late = {
      ...sea,
      documents: sea.documents.map((document) => ({
        ...document,
        departureDate: '2026-12-02',
      })),
    };
    const { findings } = checkSet(late);
    expect(findings.map(({ field }) => field)).toEqual(['departureDate']);
    expect(findings[0]?.values).toHaveLength(5);
  });

  test('warns when a sea term is used for air freight', () => {
    const { report } = generateDocuments({
      ...AIR_SHIPMENT,
      incotermCode: 'FOB',
    });
    expect(report.findings.map(({ ruleId }) => ruleId)).toEqual([
      'term-and-transport',
    ]);
  });

  test('does not call a single paper consistent', () => {
    const invoice = documentOf(air.documents, 'commercialInvoice');
    expect(
      checkDocuments({
        documents: [invoice],
        requiredDocuments: ['commercialInvoice'],
      }).status,
    ).toBe('insufficient');
  });

  test('rejects misspelled fields and unknown rules instead of ignoring them', () => {
    expect(() =>
      checkDocuments({
        documents: [{ kind: 'packingList', grossWeight: '12' } as never],
      }),
    ).toThrow('grossWeight');
    expect(() =>
      checkDocuments({ documents: air.documents, skipRules: ['weight'] }),
    ).toThrow('Unknown rule "weight"');
  });
});

describe('planted mistakes', () => {
  test('raises no finding on differences document clerks accept', () => {
    expect(findFalseAlarms()).toEqual([]);
  });

  test('lets no wrong value pass silently beyond the known gaps', () => {
    const missed = measureWrongValues().silentlyMissed.map(
      ({ document, field, mistake }) => `${document} ${field}: ${mistake}`,
    );
    expect([...new Set(missed)].toSorted()).toMatchInlineSnapshot(`
      [
        "billOfLading portOfDischarge: other wording",
        "billOfLading portOfLoading: other wording",
        "commercialInvoice issueDate: one day late",
        "commercialInvoice portOfDischarge: other wording",
        "commercialInvoice portOfLoading: other wording",
        "customsDeclaration portOfDischarge: other wording",
        "customsDeclaration portOfLoading: other wording",
        "packingList issueDate: one day late",
        "packingList packages.lengthCm: one digit wrong",
        "packingList portOfDischarge: other wording",
        "packingList portOfLoading: other wording",
      ]
    `);
  });
});

test('describes its inputs as JSON Schema for agent tools', () => {
  expect(shipmentJsonSchema.required).toContain('packages');
  expect(checkRequestJsonSchema.required).toEqual(['documents']);
});
