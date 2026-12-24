import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import {
  currencyValidator,
  letterOfCreditValidator,
  milestoneDatesValidator,
  paymentTermValidator,
} from './contract';

export const paymentTables = {
  paymentOrders: defineTable({
    workspaceId: v.id('workspaces'),
    companyId: v.id('workspaceCompanies'),
    revision: v.number(),
    reference: v.string(),
    status: v.union(v.literal('open'), v.literal('cancelled')),
    currency: currencyValidator,
    totalMinor: v.number(),
    bookCurrency: currencyValidator,
    contractRateScaled: v.number(),
    plannedShipmentDate: v.string(),
    paymentTerms: v.array(paymentTermValidator),
    milestones: milestoneDatesValidator,
    letterOfCredit: v.union(letterOfCreditValidator, v.null()),
    isSettled: v.boolean(),
    createdBy: v.id('workspaceMembers'),
    updatedAt: v.number(),
  })
    .index('by_workspaceId_and_reference', ['workspaceId', 'reference'])
    .index('by_workspaceId_and_status_and_isSettled', [
      'workspaceId',
      'status',
      'isSettled',
    ]),
  paymentReceipts: defineTable({
    workspaceId: v.id('workspaces'),
    bankReference: v.string(),
    receivedDate: v.string(),
    payerName: v.string(),
    paymentNote: v.string(),
    currency: currencyValidator,
    amountMinor: v.number(),
    unallocatedMinor: v.number(),
    bookCurrency: currencyValidator,
    rateScaled: v.number(),
    status: v.union(v.literal('active'), v.literal('voided')),
    payerApproval: v.union(
      v.object({ approvedBy: v.id('workspaceMembers'), reason: v.string() }),
      v.null(),
    ),
    recordedBy: v.id('workspaceMembers'),
  })
    .index('by_workspaceId_and_bankReference', ['workspaceId', 'bankReference'])
    .index('by_workspaceId_and_status_and_unallocatedMinor', [
      'workspaceId',
      'status',
      'unallocatedMinor',
    ]),
  paymentAllocations: defineTable({
    receiptId: v.id('paymentReceipts'),
    orderId: v.id('paymentOrders'),
    amountMinor: v.number(),
    bankChargesMinor: v.number(),
    receiptRateScaled: v.number(),
    isReversed: v.boolean(),
  })
    .index('by_orderId_and_isReversed', ['orderId', 'isReversed'])
    .index('by_receiptId_and_isReversed', ['receiptId', 'isReversed']),
  paymentEvents: defineTable({
    workspaceId: v.id('workspaces'),
    orderId: v.union(v.id('paymentOrders'), v.null()),
    receiptId: v.union(v.id('paymentReceipts'), v.null()),
    actorId: v.id('workspaceMembers'),
    kind: v.union(
      v.literal('orderCreated'),
      v.literal('orderCancelled'),
      v.literal('letterOfCreditRecorded'),
      v.literal('milestoneRecorded'),
      v.literal('milestoneOverridden'),
      v.literal('receiptRecorded'),
      v.literal('receiptVoided'),
      v.literal('payerApproved'),
      v.literal('moneyAllocated'),
      v.literal('allocationReversed'),
    ),
    detail: v.string(),
    occurredAt: v.number(),
  })
    .index('by_orderId', ['orderId'])
    .index('by_receiptId', ['receiptId']),
};
