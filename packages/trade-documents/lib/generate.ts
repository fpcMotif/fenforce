import { fobAmount, packageTotal } from './arithmetic-rules';
import { checkDocuments, type CheckReport } from './check';
import {
  cubicMetres,
  currencyDigits,
  formatDecimal,
  lineAmount,
  parseDecimal,
  roundDecimal,
  sumDecimals,
} from './decimal';
import { declarationTerm, hsSubheading } from './normalize';
import {
  shipmentSchema,
  type CheckRequestInput,
  type Shipment,
  type ShipmentInput,
  type TradeDocument,
} from './schema';

export type GeneratedDocuments = {
  documents: TradeDocument[];
  report: CheckReport;
};

type ShipmentTotals = {
  totalAmount: string;
  fobAmount: string | undefined;
  packageCount: number;
  netWeightKg: string;
  grossWeightKg: string;
  volumeCbm: string;
};

const ONE_KILOGRAM = parseDecimal('1');
const SMALLEST_DECLARED_WEIGHT = parseDecimal('0.01');
const VOLUME_DIGITS = 3;

const calculateTotals = (shipment: Shipment): ShipmentTotals => {
  const digits = currencyDigits(shipment.currency);
  const totalAmount = formatDecimal(
    sumDecimals(
      shipment.lines.map(({ quantity, unitPrice }) =>
        lineAmount(quantity, unitPrice, shipment.currency),
      ),
    ),
    digits,
  );
  const fob = fobAmount({ ...shipment, totalAmount });
  return {
    totalAmount,
    fobAmount: fob === undefined ? undefined : formatDecimal(fob, digits),
    packageCount: shipment.packages.reduce((sum, { count }) => sum + count, 0),
    netWeightKg: formatDecimal(packageTotal(shipment.packages, 'netWeightKg')),
    grossWeightKg: formatDecimal(
      packageTotal(shipment.packages, 'grossWeightKg'),
    ),
    volumeCbm: formatDecimal(
      roundDecimal(
        sumDecimals(
          shipment.packages.map(({ lengthCm, widthCm, heightCm, count }) =>
            cubicMetres(lengthCm, widthCm, heightCm, count),
          ),
        ),
        VOLUME_DIGITS,
      ),
    ),
  };
};

const sharedHeader = (shipment: Shipment) => ({
  issueDate: shipment.invoiceDate,
  invoiceNumber: shipment.invoiceNumber,
  contractNumber: shipment.contractNumber,
  letterOfCreditNumber: shipment.letterOfCreditNumber,
  exporterName: shipment.exporter.name,
  exporterAddress: shipment.exporter.address,
  exporterCountry: shipment.exporter.countryCode,
  importerName: shipment.importer.name,
  importerAddress: shipment.importer.address,
  destinationCountry: shipment.importer.countryCode,
  transportMode: shipment.transportMode,
  portOfLoading: shipment.portOfLoading,
  portOfDischarge: shipment.portOfDischarge,
  vesselOrFlight: shipment.vesselOrFlight,
  departureDate: shipment.departureDate,
  shippingMarks: shipment.shippingMarks,
  packages: [],
});

const pricedLines = (shipment: Shipment) =>
  shipment.lines.map((line) => ({
    itemCode: line.itemCode,
    description: line.description,
    descriptionZh: line.descriptionZh,
    hsCode: hsSubheading(line.hsCode),
    quantity: line.quantity,
    unit: line.unit,
    unitPrice: line.unitPrice,
    amount: formatDecimal(
      lineAmount(line.quantity, line.unitPrice, shipment.currency),
      currencyDigits(shipment.currency),
    ),
    originCountry: line.originCountry,
  }));

const createInvoice = (
  shipment: Shipment,
  totals: ShipmentTotals,
): TradeDocument => ({
  ...sharedHeader(shipment),
  kind: 'commercialInvoice',
  invoiceNumber: undefined,
  documentNumber: shipment.invoiceNumber,
  incotermCode: shipment.incotermCode,
  incotermPlace: shipment.incotermPlace,
  currency: shipment.currency,
  paymentTerms: shipment.paymentTerms,
  totalAmount: totals.totalAmount,
  freightAmount: shipment.freightAmount,
  insuranceAmount: shipment.insuranceAmount,
  hsEdition: shipment.hsEdition,
  lines: pricedLines(shipment),
});

const packedLines = (shipment: Shipment) =>
  [
    ...new Set(
      shipment.packages.flatMap(({ contents }) =>
        contents.map(({ itemCode }) => itemCode),
      ),
    ),
  ].map((itemCode) => {
    const ordered = shipment.lines.find((line) => line.itemCode === itemCode);
    const packed = shipment.packages.flatMap(({ count, contents }) =>
      contents
        .filter((content) => content.itemCode === itemCode)
        .map((content) => ({ ...content, count: BigInt(count) })),
    );
    return {
      itemCode,
      description: ordered?.description,
      quantity: formatDecimal(
        sumDecimals(
          packed.map(({ quantity, count }) => parseDecimal(quantity) * count),
        ),
      ),
      unit: ordered?.unit,
      netWeightKg: formatDecimal(
        sumDecimals(
          packed.map(
            ({ netWeightKg, count }) => parseDecimal(netWeightKg) * count,
          ),
        ),
      ),
    };
  });

const createPackingList = (
  shipment: Shipment,
  totals: ShipmentTotals,
): TradeDocument => ({
  ...sharedHeader(shipment),
  kind: 'packingList',
  documentNumber: `PL-${shipment.invoiceNumber}`,
  packageCount: totals.packageCount,
  netWeightKg: totals.netWeightKg,
  grossWeightKg: totals.grossWeightKg,
  volumeCbm: totals.volumeCbm,
  lines: packedLines(shipment),
  packages: shipment.packages,
});

// Since April 2024 the Chinese form takes two decimals below one kilogram, where it used to print 1.
const declaredWeight = (value: string) => {
  const weight = parseDecimal(value);
  if (weight >= ONE_KILOGRAM) return value;
  const rounded = roundDecimal(weight, 2);
  return formatDecimal(rounded > 0n ? rounded : SMALLEST_DECLARED_WEIGHT);
};

const createDeclaration = (
  shipment: Shipment,
  totals: ShipmentTotals,
): TradeDocument => ({
  ...sharedHeader(shipment),
  kind: 'customsDeclaration',
  issueDate: undefined,
  incotermCode: declarationTerm(shipment.incotermCode),
  currency: shipment.currency,
  totalAmount: totals.totalAmount,
  freightAmount: shipment.freightAmount,
  insuranceAmount: shipment.insuranceAmount,
  packageCount: totals.packageCount,
  netWeightKg: declaredWeight(totals.netWeightKg),
  grossWeightKg: declaredWeight(totals.grossWeightKg),
  hsEdition: shipment.hsEdition,
  lines: pricedLines(shipment).map((line, index) => ({
    ...line,
    hsCode: shipment.lines[index]?.hsCode,
  })),
});

const createOriginCertificate = (
  shipment: Shipment,
  totals: ShipmentTotals,
): TradeDocument => ({
  ...sharedHeader(shipment),
  kind: 'certificateOfOrigin',
  issueDate: undefined,
  tradeAgreement: shipment.tradeAgreement,
  hsEdition: shipment.hsEdition,
  ...(shipment.lines.some(({ originCriterion }) => originCriterion === 'RVC')
    ? { currency: shipment.currency, fobAmount: totals.fobAmount }
    : {}),
  lines: shipment.lines.map((line) => ({
    itemCode: line.itemCode,
    description: line.description,
    hsCode: hsSubheading(line.hsCode),
    quantity: line.quantity,
    unit: line.unit,
    originCountry: line.originCountry,
    originCriterion: line.originCriterion,
  })),
});

export type GenerateOptions = Omit<CheckRequestInput, 'documents'>;

export const generateDocuments = (
  input: ShipmentInput,
  options: GenerateOptions = {},
): GeneratedDocuments => {
  const shipment = shipmentSchema.parse(input);
  const totals = calculateTotals(shipment);
  const documents = [
    createInvoice(shipment, totals),
    createPackingList(shipment, totals),
    createDeclaration(shipment, totals),
    ...(shipment.tradeAgreement === undefined
      ? []
      : [createOriginCertificate(shipment, totals)]),
  ];
  return { documents, report: checkDocuments({ ...options, documents }) };
};
