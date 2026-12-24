import { z } from 'zod';

const decimalSchema = z
  .string()
  .regex(/^\d{1,15}(\.\d{1,6})?$/)
  .describe('Unsigned decimal as text, such as "1250.50"');
const textSchema = z.string().trim().min(1).max(2000);
const dateSchema = z.iso.date();
const countrySchema = z
  .string()
  .regex(/^[A-Z]{2}$/)
  .describe('ISO 3166-1 alpha-2 country code');
const currencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .describe('ISO 4217 currency code');
const hsCodeSchema = z
  .string()
  .regex(/^\d{4}\.?\d{2}(\.?\d{2}){0,2}$/)
  .describe('HS or national tariff code, 6 to 10 digits');

export const INCOTERM_CODES = [
  'EXW',
  'FCA',
  'FAS',
  'FOB',
  'CFR',
  'CIF',
  'CPT',
  'CIP',
  'DAP',
  'DPU',
  'DDP',
] as const;
const incotermSchema = z.enum(INCOTERM_CODES);
const transportModeSchema = z.enum(['sea', 'air', 'rail', 'road']);
const hsEditionSchema = z.enum(['2022', '2028']);
const originCriterionSchema = z
  .enum(['WO', 'PE', 'CTC', 'RVC', 'CR'])
  .describe(
    'WO wholly obtained, PE originating materials only, CTC tariff change, RVC regional value content, CR chemical reaction',
  );

export const DOCUMENT_KINDS = [
  'commercialInvoice',
  'packingList',
  'customsDeclaration',
  'certificateOfOrigin',
  'billOfLading',
] as const;
export const documentKindSchema = z.enum(DOCUMENT_KINDS);

const packageContentSchema = z.strictObject({
  itemCode: textSchema,
  quantity: decimalSchema.describe('Quantity inside one package'),
  netWeightKg: decimalSchema.describe('Net weight inside one package'),
});

const packageGroupSchema = z.strictObject({
  packageType: textSchema.describe('Such as CTNS, PALLETS or DRUMS'),
  count: z.int().positive().max(100_000),
  contents: z.array(packageContentSchema).min(1),
  grossWeightKg: decimalSchema.describe('Gross weight of one package'),
  lengthCm: decimalSchema,
  widthCm: decimalSchema,
  heightCm: decimalSchema,
});

const partySchema = z.strictObject({
  name: textSchema,
  address: textSchema,
  countryCode: countrySchema,
});

const shipmentLineSchema = z.strictObject({
  itemCode: textSchema,
  description: textSchema,
  descriptionZh: textSchema.optional(),
  hsCode: hsCodeSchema.describe(
    'Tariff code of the exporting country, decided by a person',
  ),
  quantity: decimalSchema,
  unit: textSchema,
  unitPrice: decimalSchema,
  originCountry: countrySchema,
  originCriterion: originCriterionSchema.optional(),
});

export const shipmentSchema = z.strictObject({
  invoiceNumber: textSchema,
  invoiceDate: dateSchema,
  contractNumber: textSchema,
  letterOfCreditNumber: textSchema.optional(),
  exporter: partySchema,
  importer: partySchema,
  incotermCode: incotermSchema,
  incotermPlace: textSchema,
  currency: currencySchema,
  paymentTerms: textSchema,
  freightAmount: decimalSchema.optional(),
  insuranceAmount: decimalSchema.optional(),
  transportMode: transportModeSchema,
  portOfLoading: textSchema,
  portOfDischarge: textSchema,
  vesselOrFlight: textSchema,
  departureDate: dateSchema,
  shippingMarks: textSchema.default('N/M'),
  hsEdition: hsEditionSchema.default('2022'),
  tradeAgreement: textSchema
    .optional()
    .describe('Such as RCEP. A certificate of origin is drafted when set'),
  lines: z.array(shipmentLineSchema).min(1).max(500),
  packages: z.array(packageGroupSchema).min(1).max(2000),
});

const documentLineSchema = z.strictObject({
  itemCode: textSchema.optional(),
  description: textSchema.optional(),
  descriptionZh: textSchema.optional(),
  hsCode: hsCodeSchema.optional(),
  quantity: decimalSchema.optional(),
  unit: textSchema.optional(),
  unitPrice: decimalSchema.optional(),
  amount: decimalSchema.optional(),
  netWeightKg: decimalSchema.optional(),
  originCountry: countrySchema.optional(),
  originCriterion: originCriterionSchema.optional(),
});

export const tradeDocumentSchema = z
  .strictObject({
    kind: documentKindSchema,
    documentNumber: textSchema.optional(),
    issueDate: dateSchema.optional(),
    invoiceNumber: textSchema.optional(),
    contractNumber: textSchema.optional(),
    letterOfCreditNumber: textSchema.optional(),
    exporterName: textSchema.optional(),
    exporterAddress: textSchema.optional(),
    exporterCountry: countrySchema.optional(),
    importerName: textSchema.optional(),
    importerAddress: textSchema.optional(),
    destinationCountry: countrySchema.optional(),
    incotermCode: incotermSchema.optional(),
    incotermPlace: textSchema.optional(),
    currency: currencySchema.optional(),
    paymentTerms: textSchema.optional(),
    totalAmount: decimalSchema.optional(),
    freightAmount: decimalSchema.optional(),
    insuranceAmount: decimalSchema.optional(),
    fobAmount: decimalSchema.optional(),
    transportMode: transportModeSchema.optional(),
    portOfLoading: textSchema.optional(),
    portOfDischarge: textSchema.optional(),
    vesselOrFlight: textSchema.optional(),
    departureDate: dateSchema.optional(),
    packageCount: z.int().positive().optional(),
    netWeightKg: decimalSchema.optional(),
    grossWeightKg: decimalSchema.optional(),
    volumeCbm: decimalSchema.optional(),
    shippingMarks: textSchema.optional(),
    hsEdition: hsEditionSchema.optional(),
    tradeAgreement: textSchema.optional(),
    lines: z.array(documentLineSchema).max(500).default([]),
    packages: z.array(packageGroupSchema).max(2000).default([]),
  })
  .describe(
    'One trade document as printed. Leave out anything the paper does not show; never fill it in from another document',
  );

export const letterOfCreditSchema = z.strictObject({
  number: textSchema,
  currency: currencySchema,
  amount: decimalSchema,
  amountTolerancePercent: z
    .number()
    .min(0)
    .max(100)
    .multipleOf(0.01)
    .default(0)
    .describe('10 when the credit says "about" or "approximately"'),
  beneficiaryName: textSchema,
  applicantName: textSchema,
  latestShipmentDate: dateSchema,
  goodsDescription: textSchema,
});

export const checkRequestSchema = z.strictObject({
  documents: z.array(tradeDocumentSchema).min(1).max(20),
  requiredDocuments: z
    .array(documentKindSchema)
    .default(['commercialInvoice', 'packingList']),
  letterOfCredit: letterOfCreditSchema.optional(),
  knownClassifications: z
    .array(z.strictObject({ itemCode: textSchema, hsCode: hsCodeSchema }))
    .default([])
    .describe('Codes used for the same items on earlier cleared shipments'),
  skipRules: z.array(textSchema).default([]),
});

export type Shipment = z.output<typeof shipmentSchema>;
export type ShipmentInput = z.input<typeof shipmentSchema>;
export type TradeDocument = z.output<typeof tradeDocumentSchema>;
export type DocumentLine = z.output<typeof documentLineSchema>;
export type DocumentKind = z.output<typeof documentKindSchema>;
export type IncotermCode = z.output<typeof incotermSchema>;
export type CheckRequest = z.output<typeof checkRequestSchema>;
export type CheckRequestInput = z.input<typeof checkRequestSchema>;
