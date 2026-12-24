import type { CheckReport } from './check';
import type { DocumentKind, DocumentLine, TradeDocument } from './schema';

type Field = Exclude<keyof TradeDocument, 'kind' | 'lines' | 'packages'>;

const TITLES: Record<DocumentKind, string> = {
  commercialInvoice: 'Commercial Invoice 商业发票',
  packingList: 'Packing List 装箱单',
  customsDeclaration: 'Export Declaration Data 出口报关单草稿',
  certificateOfOrigin: 'Certificate of Origin Application 原产地证申请草稿',
  billOfLading: 'Bill of Lading 提单',
};

// Customs, brokers and issuing bodies give these their legal form, so the print must not look issued.
const DRAFT_NOTES: Partial<Record<DocumentKind, string>> = {
  customsDeclaration:
    'Data for the customs broker. This is not a filed declaration. 仅供报关行录入，非正式报关单。',
  certificateOfOrigin:
    'Data for the issuing body. This is not a certificate until the body signs and seals it. 须经签证机构签发后生效。',
  billOfLading:
    'Copy of carrier data. Only the carrier can issue this document.',
};

const FIELD_LABELS: [Field, string][] = [
  ['documentNumber', 'No. 编号'],
  ['issueDate', 'Date 日期'],
  ['exporterName', 'Exporter 出口商'],
  ['exporterAddress', 'Exporter address 出口商地址'],
  ['exporterCountry', 'Exporting country 出口国'],
  ['importerName', 'Importer 进口商'],
  ['importerAddress', 'Importer address 进口商地址'],
  ['destinationCountry', 'Destination country 目的国'],
  ['invoiceNumber', 'Invoice no. 发票号'],
  ['contractNumber', 'Contract no. 合同号'],
  ['letterOfCreditNumber', 'L/C no. 信用证号'],
  ['tradeAgreement', 'Trade agreement 贸易协定'],
  ['incotermCode', 'Delivery term 成交方式'],
  ['incotermPlace', 'Delivery place 交货地点'],
  ['paymentTerms', 'Payment 付款方式'],
  ['transportMode', 'Transport 运输方式'],
  ['portOfLoading', 'Port of loading 装货港'],
  ['portOfDischarge', 'Port of discharge 卸货港'],
  ['vesselOrFlight', 'Vessel or flight 船名航次'],
  ['departureDate', 'Departure 启运日期'],
  ['shippingMarks', 'Marks 唛头'],
  ['hsEdition', 'HS edition 编码版本'],
];

const TOTAL_LABELS: [Field, string][] = [
  ['totalAmount', 'Total 总价'],
  ['freightAmount', 'Freight included 含运费'],
  ['insuranceAmount', 'Insurance included 含保费'],
  ['fobAmount', 'FOB value 离岸价'],
  ['currency', 'Currency 币制'],
  ['packageCount', 'Packages 件数'],
  ['netWeightKg', 'Net weight kg 净重'],
  ['grossWeightKg', 'Gross weight kg 毛重'],
  ['volumeCbm', 'Volume m³ 体积'],
];

const LINE_LABELS: [keyof DocumentLine, string][] = [
  ['itemCode', 'Item 货号'],
  ['description', 'Description 品名'],
  ['descriptionZh', '中文品名'],
  ['hsCode', 'HS code 商品编号'],
  ['originCountry', 'Origin 原产国'],
  ['originCriterion', 'Origin criterion 原产标准'],
  ['quantity', 'Quantity 数量'],
  ['unit', 'Unit 单位'],
  ['unitPrice', 'Unit price 单价'],
  ['amount', 'Amount 金额'],
  ['netWeightKg', 'Net kg 净重'],
];

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (value: string | number) =>
  String(value).replace(
    /[&<>"']/g,
    (character) => HTML_ENTITIES[character] ?? character,
  );

const renderFields = (document: TradeDocument, labels: [Field, string][]) =>
  labels
    .flatMap(([field, label]) => {
      const value = document[field];
      return value === undefined
        ? []
        : [`<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`];
    })
    .join('');

const renderTable = (headings: string[], rows: (string | number)[][]) =>
  `<table><thead><tr>${headings.map((heading) => `<th>${heading}</th>`).join('')}</tr></thead><tbody>${rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table>`;

const renderLines = ({ lines }: TradeDocument) => {
  const columns = LINE_LABELS.filter(([field]) =>
    lines.some((line) => line[field] !== undefined),
  );
  return lines.length === 0
    ? ''
    : renderTable(
        columns.map(([, label]) => label),
        lines.map((line) => columns.map(([field]) => line[field] ?? '')),
      );
};

const renderPackages = ({ packages }: TradeDocument) => {
  if (packages.length === 0) return '';
  let nextNumber = 1;
  const rows = packages.map((group) => {
    const first = nextNumber;
    nextNumber += group.count;
    return [
      group.count === 1 ? first : `${first}-${nextNumber - 1}`,
      group.packageType,
      group.contents
        .map(({ itemCode, quantity }) => `${itemCode} × ${quantity}`)
        .join(', '),
      group.contents.map(({ netWeightKg }) => netWeightKg).join(' + '),
      group.grossWeightKg,
      `${group.lengthCm} × ${group.widthCm} × ${group.heightCm}`,
    ];
  });
  return renderTable(
    [
      'Package no. 箱号',
      'Type 包装',
      'Contents of each 每件内容',
      'Net kg each 每件净重',
      'Gross kg each 每件毛重',
      'Size cm 尺寸',
    ],
    rows,
  );
};

const STYLE = `@page{size:A4;margin:14mm}body{font:12px/1.45 "Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei","WenQuanYi Zen Hei",sans-serif;color:#111;max-width:182mm;margin:0 auto}h1{font-size:20px;margin:0 0 12px}.note{border:1px solid #8a5a00;padding:6px 8px;margin:0 0 12px}.blocked{border-color:#a40000;color:#a40000;font-weight:700}dl{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;margin:0 0 14px}dt{font-size:10px;color:#555}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;margin:0 0 14px}th,td{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top;font-variant-numeric:tabular-nums}th{font-size:10px;background:#f2f2f2}tr{break-inside:avoid}`;

const renderNotes = (
  { kind }: TradeDocument,
  status: CheckReport['status'],
) => {
  const draftNote = DRAFT_NOTES[kind];
  const blockedNote =
    status === 'blocked'
      ? '<p class="note blocked">Do not send. The document check found mismatches. 单证不符，请勿寄出。</p>'
      : '';
  return `${blockedNote}${draftNote === undefined ? '' : `<p class="note">${draftNote}</p>`}`;
};

export const renderDocument = (
  document: TradeDocument,
  { status }: Pick<CheckReport, 'status'>,
): string =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${TITLES[document.kind]} ${escapeHtml(document.invoiceNumber ?? document.documentNumber ?? '')}</title><style>${STYLE}</style></head><body><h1>${TITLES[document.kind]}</h1>${renderNotes(document, status)}<dl>${renderFields(document, FIELD_LABELS)}</dl>${renderLines(document)}${renderPackages(document)}<dl>${renderFields(document, TOTAL_LABELS)}</dl></body></html>`;
