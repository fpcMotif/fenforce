import type {
  CheckRequestInput,
  ShipmentInput,
  TradeDocument,
} from '../../index';

// Every company, price, code and reference below is invented.
export const SEA_SHIPMENT: ShipmentInput = {
  invoiceNumber: 'SAMPLE-INV-001',
  invoiceDate: '2026-11-02',
  contractNumber: 'SAMPLE-SC-001',
  letterOfCreditNumber: 'SAMPLE-LC-77',
  exporter: {
    name: 'Example Ningbo Trading Co., Ltd.',
    address: '1 Sample Road, Ningbo, China',
    countryCode: 'CN',
  },
  importer: {
    name: 'Example Homewares Pty Limited',
    address: '2 Sample Street, Fremantle, Australia',
    countryCode: 'AU',
  },
  incotermCode: 'CIF',
  incotermPlace: 'Fremantle',
  currency: 'USD',
  paymentTerms: 'Letter of credit at sight',
  freightAmount: '1850.00',
  insuranceAmount: '96.40',
  transportMode: 'sea',
  portOfLoading: 'Ningbo, China',
  portOfDischarge: 'Fremantle, Australia',
  vesselOrFlight: 'SAMPLE STAR V.026S',
  departureDate: '2026-11-12',
  shippingMarks: 'EXAMPLE HOMEWARES / FREMANTLE / C/NO. 1-250',
  tradeAgreement: 'RCEP',
  lines: [
    {
      itemCode: 'MUG-350',
      description: 'Porcelain mug 350 ml',
      descriptionZh: '瓷杯',
      hsCode: '6911101900',
      quantity: '7200',
      unit: 'PCS',
      unitPrice: '1.235',
      originCountry: 'CN',
      originCriterion: 'CTC',
    },
    {
      itemCode: 'LED-09',
      description: 'LED lamp 9 W',
      descriptionZh: 'LED灯泡',
      hsCode: '8539520000',
      quantity: '10000',
      unit: 'PCS',
      unitPrice: '0.87',
      originCountry: 'CN',
      originCriterion: 'RVC',
    },
  ],
  packages: [
    {
      packageType: 'CTNS',
      count: 150,
      contents: [{ itemCode: 'MUG-350', quantity: '48', netWeightKg: '15.6' }],
      grossWeightKg: '17.1',
      lengthCm: '52',
      widthCm: '36',
      heightCm: '41',
    },
    {
      packageType: 'CTNS',
      count: 100,
      contents: [{ itemCode: 'LED-09', quantity: '100', netWeightKg: '4.2' }],
      grossWeightKg: '5.35',
      lengthCm: '60',
      widthCm: '32',
      heightCm: '28',
    },
  ],
};

export const AIR_SHIPMENT: ShipmentInput = {
  invoiceNumber: 'SAMPLE-INV-002',
  invoiceDate: '2026-12-01',
  contractNumber: 'SAMPLE-SC-002',
  exporter: {
    name: 'Example Shenzhen Electronics Co., Ltd.',
    address: '3 Sample Avenue, Shenzhen, China',
    countryCode: 'CN',
  },
  importer: {
    name: 'Example Messtechnik GmbH',
    address: 'Musterstrasse 4, Munich, Germany',
    countryCode: 'DE',
  },
  incotermCode: 'FCA',
  incotermPlace: 'Shenzhen Airport',
  currency: 'EUR',
  paymentTerms: '30% deposit, 70% before shipment',
  transportMode: 'air',
  portOfLoading: 'Shenzhen Airport',
  portOfDischarge: 'Munich Airport',
  vesselOrFlight: 'XX 1234',
  departureDate: '2026-12-04',
  lines: [
    {
      itemCode: 'SENSOR-A',
      description: 'Digital thermometer probe',
      descriptionZh: '数字温度计探头',
      hsCode: '9025191090',
      quantity: '300',
      unit: 'SETS',
      unitPrice: '14.2',
      originCountry: 'CN',
    },
    {
      itemCode: 'CABLE-2M',
      description: 'Connector cable 2 m',
      descriptionZh: '连接线',
      hsCode: '8544421900',
      quantity: '300',
      unit: 'PCS',
      unitPrice: '1.05',
      originCountry: 'VN',
    },
  ],
  packages: [
    {
      packageType: 'CTNS',
      count: 6,
      contents: [
        { itemCode: 'SENSOR-A', quantity: '50', netWeightKg: '9' },
        { itemCode: 'CABLE-2M', quantity: '50', netWeightKg: '3.5' },
      ],
      grossWeightKg: '13.8',
      lengthCm: '50',
      widthCm: '40',
      heightCm: '35',
    },
  ],
};

export const BULK_SHIPMENT: ShipmentInput = {
  invoiceNumber: 'SAMPLE-INV-003',
  invoiceDate: '2026-12-10',
  contractNumber: 'SAMPLE-SC-003',
  exporter: {
    name: 'Example Qingdao Chemical Company Limited',
    address: '5 Sample Harbour Road, Qingdao, China',
    countryCode: 'CN',
  },
  importer: {
    name: 'Example Coatings Inc.',
    address: '6 Sample Drive, Houston, United States',
    countryCode: 'US',
  },
  incotermCode: 'FOB',
  incotermPlace: 'Qingdao',
  currency: 'USD',
  paymentTerms: 'T/T 60 days after shipment',
  transportMode: 'sea',
  portOfLoading: 'Qingdao',
  portOfDischarge: 'Houston',
  vesselOrFlight: 'SAMPLE OCEAN 114E',
  departureDate: '2026-12-18',
  lines: [
    {
      itemCode: 'TIO2-R',
      description: 'Titanium dioxide pigment, rutile',
      descriptionZh: '钛白粉',
      hsCode: '3206111000',
      quantity: '20000',
      unit: 'KGS',
      unitPrice: '2.145',
      originCountry: 'CN',
    },
  ],
  packages: [
    {
      packageType: 'PALLETS',
      count: 20,
      contents: [{ itemCode: 'TIO2-R', quantity: '1000', netWeightKg: '1000' }],
      grossWeightKg: '1042.5',
      lengthCm: '110',
      widthCm: '110',
      heightCm: '125',
    },
  ],
};

export const LETTER_OF_CREDIT: NonNullable<
  CheckRequestInput['letterOfCredit']
> = {
  number: 'SAMPLE-LC-77',
  currency: 'USD',
  amount: '18000.00',
  beneficiaryName: 'EXAMPLE NINGBO TRADING COMPANY LIMITED',
  applicantName: 'EXAMPLE HOMEWARES PTY LTD',
  latestShipmentDate: '2026-11-30',
  goodsDescription: 'PORCELAIN MUGS AND LED LAMPS',
};

const roundUp = (value: string) => String(Math.ceil(Number(value)));

// A carrier types its own paper: capitals, whole kilograms, general goods wording and no item codes.
export const createBillOfLading = (
  packingList: TradeDocument,
): TradeDocument => ({
  kind: 'billOfLading',
  documentNumber: 'SAMPLE-BL-1',
  exporterName: packingList.exporterName?.toUpperCase().replaceAll('.', ''),
  importerName: packingList.importerName?.toUpperCase(),
  transportMode: packingList.transportMode,
  portOfLoading: packingList.portOfLoading?.split(',')[0]?.toUpperCase(),
  portOfDischarge: packingList.portOfDischarge?.split(',')[0]?.toUpperCase(),
  vesselOrFlight: packingList.vesselOrFlight,
  departureDate: packingList.departureDate,
  packageCount: packingList.packageCount,
  grossWeightKg: roundUp(packingList.grossWeightKg ?? '0'),
  volumeCbm: packingList.volumeCbm,
  shippingMarks: packingList.shippingMarks,
  lines: [],
  packages: [],
});
