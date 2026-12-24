import {
  generateDocuments,
  type CheckRequestInput,
  type ShipmentInput,
  type TradeDocument,
} from '../../index';
import {
  AIR_SHIPMENT,
  BULK_SHIPMENT,
  createBillOfLading,
  LETTER_OF_CREDIT,
  SEA_SHIPMENT,
} from './shipments';

export type DocumentSet = Omit<CheckRequestInput, 'documents'> & {
  name: string;
  documents: TradeDocument[];
};

const createSet = (
  name: string,
  shipment: ShipmentInput,
  letterOfCredit?: CheckRequestInput['letterOfCredit'],
): DocumentSet => {
  const { documents } = generateDocuments(shipment);
  const packingList = documents.find(({ kind }) => kind === 'packingList');
  if (packingList === undefined) throw new Error('No packing list');
  const presented = [...documents, createBillOfLading(packingList)];
  return {
    name,
    documents: presented,
    requiredDocuments: presented.map(({ kind }) => kind),
    knownClassifications: shipment.lines.map(({ itemCode, hsCode }) => ({
      itemCode,
      hsCode,
    })),
    ...(letterOfCredit === undefined ? {} : { letterOfCredit }),
  };
};

export const createDocumentSets = (): DocumentSet[] => [
  createSet('sea, CIF, credit, RCEP', SEA_SHIPMENT, LETTER_OF_CREDIT),
  createSet('air, FCA, mixed cartons', AIR_SHIPMENT),
  createSet('sea, FOB, sold by weight', BULK_SHIPMENT),
];

export const editDocument = (
  documentSet: DocumentSet,
  kind: TradeDocument['kind'],
  edit: (document: TradeDocument) => Partial<TradeDocument>,
): DocumentSet => ({
  ...documentSet,
  documents: documentSet.documents.map((document) =>
    document.kind === kind ? { ...document, ...edit(document) } : document,
  ),
});

// Differences that experienced document clerks accept; a finding on any of these is a false alarm.
export const createHarmlessVariants = (): DocumentSet[] => {
  const [sea, air, bulk] = createDocumentSets();
  if (sea === undefined || air === undefined || bulk === undefined)
    throw new Error('Missing document set');
  const edits: [
    string,
    DocumentSet,
    Parameters<typeof editDocument>[1],
    Parameters<typeof editDocument>[2],
  ][] = [
    [
      'company suffix spelled out',
      sea,
      'packingList',
      () => ({ exporterName: 'EXAMPLE NINGBO TRADING COMPANY LIMITED' }),
    ],
    [
      'consignee to order',
      sea,
      'billOfLading',
      () => ({ importerName: 'TO ORDER OF SAMPLE BANK' }),
    ],
    [
      'address written differently',
      sea,
      'certificateOfOrigin',
      () => ({ importerAddress: '2 Sample St, Fremantle WA' }),
    ],
    [
      'gross weight rounded to whole kilograms',
      sea,
      'customsDeclaration',
      ({ grossWeightKg }) => ({
        grossWeightKg: String(Math.floor(Number(grossWeightKg))),
      }),
    ],
    [
      'gross weight rounded down by the carrier',
      air,
      'billOfLading',
      () => ({ grossWeightKg: '82' }),
    ],
    [
      'volume to one decimal place',
      bulk,
      'billOfLading',
      () => ({ volumeCbm: '30.3' }),
    ],
    [
      'general goods wording',
      sea,
      'packingList',
      ({ lines }) => ({
        lines: lines.map((line) => ({
          ...line,
          description: line.itemCode === 'LED-09' ? 'LAMP' : 'MUG',
        })),
      }),
    ],
    [
      'unit in the singular',
      air,
      'packingList',
      ({ lines }) => ({
        lines: lines.map((line) => ({
          ...line,
          unit: line.itemCode === 'SENSOR-A' ? 'SET' : 'PIECES',
        })),
      }),
    ],
    [
      'trailing zeros',
      sea,
      'customsDeclaration',
      () => ({ totalAmount: '17592.0' }),
    ],
    [
      'tariff code with dots',
      sea,
      'certificateOfOrigin',
      ({ lines }) => ({
        lines: lines.map((line) => ({
          ...line,
          hsCode: line.itemCode === 'LED-09' ? '8539.52' : '6911.10',
        })),
      }),
    ],
    [
      'buyer tariff digits on the invoice',
      bulk,
      'commercialInvoice',
      ({ lines }) => ({
        lines: lines.map((line) => ({ ...line, hsCode: '3206110000' })),
      }),
    ],
    [
      'voyage written with MV and VOY',
      sea,
      'billOfLading',
      () => ({ vesselOrFlight: 'MV SAMPLE STAR VOY 026S' }),
    ],
    [
      'port with country',
      bulk,
      'billOfLading',
      () => ({ portOfLoading: 'QINGDAO PORT, CHINA' }),
    ],
    [
      'lines in another order',
      sea,
      'packingList',
      ({ lines }) => ({ lines: lines.toReversed() }),
    ],
    [
      'one line split in two',
      sea,
      'packingList',
      ({ lines }) => ({
        lines: lines.flatMap((line) =>
          line.itemCode === 'LED-09'
            ? [
                { ...line, quantity: '4000', netWeightKg: '168' },
                { ...line, quantity: '6000', netWeightKg: '252' },
              ]
            : [line],
        ),
      }),
    ],
    [
      'broker declaration without item codes',
      sea,
      'customsDeclaration',
      ({ lines }) => ({
        lines: lines.map(({ itemCode: _itemCode, ...line }) => line),
      }),
    ],
    [
      'full-width punctuation',
      sea,
      'customsDeclaration',
      () => ({ exporterName: 'Example Ningbo Trading Co．，Ltd．' }),
    ],
  ];
  return edits.map(([name, documentSet, kind, edit]) => ({
    ...editDocument(documentSet, kind, edit),
    name,
  }));
};
