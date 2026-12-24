import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import { actualKindValidator } from './dealCostActuals';
import {
  dealTermsValidator,
  quoteEvaluationValidator,
  supplierQuoteTermsValidator,
} from './dealCostContract';

export const dealCostTables = {
  suppliers: defineTable({
    workspaceId: v.id('workspaces'),
    name: v.string(),
    createdBy: v.id('workspaceMembers'),
    createdAt: v.number(),
  }).index('by_workspaceId_and_name', ['workspaceId', 'name']),
  dealCostings: defineTable({
    workspaceId: v.id('workspaces'),
    companyId: v.union(v.id('workspaceCompanies'), v.null()),
    revision: v.number(),
    status: v.union(v.literal('open'), v.literal('ordered')),
    terms: dealTermsValidator,
    createdBy: v.id('workspaceMembers'),
    updatedBy: v.id('workspaceMembers'),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index('by_workspaceId', ['workspaceId']),
  supplierQuotes: defineTable({
    workspaceId: v.id('workspaces'),
    costingId: v.id('dealCostings'),
    supplierId: v.id('suppliers'),
    reference: v.string(),
    terms: supplierQuoteTermsValidator,
    recordedBy: v.id('workspaceMembers'),
    recordedAt: v.number(),
  }).index('by_costingId', ['costingId']),
  supplierPurchaseOrders: defineTable({
    workspaceId: v.id('workspaces'),
    costingId: v.id('dealCostings'),
    supplierId: v.id('suppliers'),
    quoteId: v.id('supplierQuotes'),
    reference: v.string(),
    reason: v.string(),
    dealTerms: dealTermsValidator,
    quoteTerms: supplierQuoteTermsValidator,
    plan: quoteEvaluationValidator,
    orderedBy: v.id('workspaceMembers'),
    orderedAt: v.number(),
  })
    .index('by_costingId', ['costingId'])
    .index('by_workspaceId_and_reference', ['workspaceId', 'reference']),
  dealActualAmounts: defineTable({
    workspaceId: v.id('workspaces'),
    costingId: v.id('dealCostings'),
    kind: actualKindValidator,
    amountCnyMinor: v.number(),
    settled: v.boolean(),
    documentReference: v.string(),
    recordedBy: v.id('workspaceMembers'),
    recordedAt: v.number(),
  }).index('by_costingId_and_kind_and_documentReference', [
    'costingId',
    'kind',
    'documentReference',
  ]),
};
