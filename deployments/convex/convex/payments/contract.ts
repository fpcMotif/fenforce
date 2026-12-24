import { type Infer, v } from 'convex/values';

export const currencyValidator = v.union(
  v.literal('USD'),
  v.literal('EUR'),
  v.literal('GBP'),
  v.literal('AUD'),
  v.literal('CNY'),
  v.literal('HKD'),
  v.literal('SGD'),
  v.literal('AED'),
  v.literal('JPY'),
  v.literal('KRW'),
  v.literal('VND'),
  v.literal('KWD'),
);

export const milestoneValidator = v.union(
  v.literal('contractSigned'),
  v.literal('productionStarted'),
  v.literal('goodsReady'),
  v.literal('shipped'),
  v.literal('documentsPresented'),
  v.literal('documentsReleased'),
);

const nullableDateValidator = v.union(v.string(), v.null());

export const milestoneDatesValidator = v.object({
  contractSigned: nullableDateValidator,
  productionStarted: nullableDateValidator,
  goodsReady: nullableDateValidator,
  shipped: nullableDateValidator,
  documentsPresented: nullableDateValidator,
  documentsReleased: nullableDateValidator,
});

export const gateValidator = v.union(
  v.literal('startProduction'),
  v.literal('shipGoods'),
  v.literal('releaseDocuments'),
);

export const paymentTermValidator = v.object({
  name: v.string(),
  method: v.union(v.literal('bankTransfer'), v.literal('letterOfCredit')),
  shareBasisPoints: v.number(),
  dueAfter: milestoneValidator,
  dueInDays: v.number(),
  requiredBefore: v.union(gateValidator, v.null()),
});

export const letterOfCreditValidator = v.object({
  number: v.string(),
  payingBank: v.string(),
  currency: currencyValidator,
  amountMinor: v.number(),
  toleranceBasisPoints: v.number(),
  latestShipmentDate: v.string(),
  expiryDate: v.string(),
  presentationDays: v.number(),
});

export const paymentTermsPresetValidator = v.union(
  v.literal('depositThenBalanceBeforeDocuments'),
  v.literal('depositThenBalanceBeforeShipment'),
  v.literal('letterOfCreditAtSight'),
  v.literal('depositThenLetterOfCredit'),
  v.literal('openAccount60Days'),
);

export type Currency = Infer<typeof currencyValidator>;
export type Milestone = Infer<typeof milestoneValidator>;
export type MilestoneDates = Infer<typeof milestoneDatesValidator>;
export type Gate = Infer<typeof gateValidator>;
export type PaymentTerm = Infer<typeof paymentTermValidator>;
export type LetterOfCredit = Infer<typeof letterOfCreditValidator>;
export type PaymentTermsPreset = Infer<typeof paymentTermsPresetValidator>;

export type OrderTerms = {
  currency: Currency;
  totalMinor: number;
  contractRateScaled: number;
  bookCurrency: Currency;
  plannedShipmentDate: string;
  paymentTerms: PaymentTerm[];
  milestones: MilestoneDates;
  letterOfCredit: LetterOfCredit | null;
};

export type Settlement = {
  amountMinor: number;
  bankChargesMinor: number;
  receiptRateScaled: number;
};
