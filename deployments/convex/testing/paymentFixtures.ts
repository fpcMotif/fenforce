import type { TestConvex } from 'convex-test';

import { api } from '../convex/_generated/api';
import type { Id } from '../convex/_generated/dataModel';
import type {
  LetterOfCredit,
  MilestoneDates,
  OrderTerms,
  PaymentTermsPreset,
} from '../convex/payments/contract';
import { parseRate } from '../convex/payments/money';
import { PAYMENT_TERMS_PRESETS } from '../convex/payments/paymentTerms';
import type schema from '../convex/schema';
import { signedInAs } from './sessionFixtures';

export const NO_MILESTONES: MilestoneDates = {
  contractSigned: null,
  productionStarted: null,
  goodsReady: null,
  shipped: null,
  documentsPresented: null,
  documentsReleased: null,
};

export const SIGNED: MilestoneDates = {
  ...NO_MILESTONES,
  contractSigned: '2026-01-05',
};

// USD 100,000.00 sold at 7.20 yuan to the dollar.
export const orderTerms = (
  preset: PaymentTermsPreset,
  changes: Partial<OrderTerms> = {},
): OrderTerms => ({
  currency: 'USD',
  totalMinor: 10_000_000,
  bookCurrency: 'CNY',
  contractRateScaled: parseRate('7.2'),
  plannedShipmentDate: '2026-03-01',
  paymentTerms: PAYMENT_TERMS_PRESETS[preset],
  milestones: SIGNED,
  letterOfCredit: null,
  ...changes,
});

export const LETTER_OF_CREDIT: LetterOfCredit = {
  number: 'LC-2026-001',
  payingBank: 'Example Trade Bank',
  currency: 'USD',
  amountMinor: 10_000_000,
  toleranceBasisPoints: 0,
  latestShipmentDate: '2026-03-10',
  expiryDate: '2026-03-31',
  presentationDays: 21,
};

export const paidAt = (
  rate: string,
  amountMinor: number,
  bankChargesMinor = 0,
) => ({ amountMinor, bankChargesMinor, receiptRateScaled: parseRate(rate) });

export const paymentWorkspace = async (test: TestConvex<typeof schema>) => {
  const admin = await signedInAs(test, 'Admin');
  const seller = await signedInAs(test, 'Seller');
  const outsider = await signedInAs(test, 'Outsider');
  const workspaceId = await admin.session.mutation(api.workspaces.create, {
    name: 'Synthetic trading',
  });
  await test.run((context) =>
    context.db.insert('workspaceMembers', {
      workspaceId,
      userId: seller.userId,
      displayName: 'Seller',
      role: 'member',
      createdAt: Date.now(),
    }),
  );
  const companyId = await admin.session.mutation(
    api.workspaceCompanies.create,
    { workspaceId, name: 'Harbor & Field Co., Ltd.' },
  );
  const createOrder = (
    reference: string,
    paymentTerms: PaymentTermsPreset = 'depositThenBalanceBeforeDocuments',
  ) =>
    seller.session.mutation(api.payments.orders.create, {
      workspaceId,
      companyId,
      reference,
      currency: 'USD',
      totalMinor: 10_000_000,
      bookCurrency: 'CNY',
      contractRate: '7.2',
      plannedShipmentDate: '2026-03-01',
      paymentTerms,
    });
  const receiptDetails = {
    workspaceId,
    bankReference: 'BANK-001',
    receivedDate: '2026-01-08',
    payerName: 'HARBOR & FIELD CO LTD',
    paymentNote: 'Deposit PI-2026-001',
    currency: 'USD' as const,
    amountMinor: 3_000_000,
    bookCurrency: 'CNY' as const,
    bookRate: '7.1',
  };
  const readOrder = (orderId: Id<'paymentOrders'>, asOfDate = '2026-01-10') =>
    seller.session.query(api.payments.orders.get, {
      workspaceId,
      orderId,
      asOfDate,
    });

  return {
    workspaceId,
    companyId,
    admin: admin.session,
    seller: seller.session,
    outsider: outsider.session,
    createOrder,
    readOrder,
    receiptDetails,
  };
};
