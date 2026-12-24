import { convexTest } from 'convex-test';
import { describe, expect, it } from 'vitest';

import {
  LETTER_OF_CREDIT,
  paymentWorkspace,
} from '../../testing/paymentFixtures';
import { api } from '../_generated/api';
import schema from '../schema';

const modules = import.meta.glob('/convex/**/*.ts');

const setUp = () => paymentWorkspace(convexTest(schema, modules));

const signedOrder = async (
  workspace: Awaited<ReturnType<typeof setUp>>,
  reference = 'PI-2026-001',
) => {
  const orderId = await workspace.createOrder(reference);
  await workspace.seller.mutation(api.payments.orders.recordMilestone, {
    workspaceId: workspace.workspaceId,
    orderId,
    expectedRevision: 1,
    milestone: 'contractSigned',
    date: '2026-01-05',
  });

  return orderId;
};

describe('payment records', () => {
  it('follows an order from deposit to released documents', async () => {
    const workspace = await setUp();
    const { workspaceId, seller, receiptDetails, readOrder } = workspace;
    const orderId = await signedOrder(workspace);
    const recordMilestone = async (
      milestone: 'productionStarted' | 'shipped' | 'documentsReleased',
      date: string,
    ) => {
      const { order } = await readOrder(orderId);

      return seller.mutation(api.payments.orders.recordMilestone, {
        workspaceId,
        orderId,
        expectedRevision: order.revision,
        milestone,
        date,
      });
    };
    const pay = async (bankReference: string, amountMinor: number) => {
      const receiptId = await seller.mutation(api.payments.receipts.record, {
        ...receiptDetails,
        bankReference,
        amountMinor,
      });
      const { suggestions } = await seller.query(
        api.payments.receipts.suggestOrders,
        { workspaceId, receiptId, asOfDate: '2026-01-10' },
      );
      const [best] = suggestions;

      if (best === undefined) {
        throw new Error('Expected a suggested order');
      }

      await seller.mutation(api.payments.receipts.allocate, {
        workspaceId,
        receiptId,
        orderId: best.orderId,
        expectedRevision: best.revision,
        amountMinor: best.suggestedAmountMinor,
        bankChargesMinor: best.suggestedBankChargesMinor,
      });
    };

    await expect(
      recordMilestone('productionStarted', '2026-01-09'),
    ).rejects.toThrow('PAYMENT_GATE_CLOSED');
    await pay('BANK-001', 2_997_500);
    await recordMilestone('productionStarted', '2026-01-09');
    await recordMilestone('shipped', '2026-03-01');
    await expect(
      recordMilestone('documentsReleased', '2026-03-05'),
    ).rejects.toThrow('PAYMENT_GATE_CLOSED');
    await pay('BANK-002', 7_000_000);
    await recordMilestone('documentsReleased', '2026-03-05');

    const { position, events } = await readOrder(orderId, '2026-03-06');
    expect(position).toMatchObject({
      outstandingMinor: 0,
      bankChargesMinor: 2_500,
      actions: [],
    });
    expect(events).toHaveLength(7);
    expect(
      await seller.query(api.payments.orders.listOpen, {
        workspaceId,
        asOfDate: '2026-03-06',
      }),
    ).toMatchObject({ orders: [], isComplete: true });
  });

  it('counts a retried bank line once and rejects a changed one', async () => {
    const { seller, receiptDetails } = await setUp();
    const first = await seller.mutation(
      api.payments.receipts.record,
      receiptDetails,
    );

    expect(
      await seller.mutation(api.payments.receipts.record, {
        ...receiptDetails,
        bankReference: ' bank-001 ',
      }),
    ).toBe(first);
    await expect(
      seller.mutation(api.payments.receipts.record, {
        ...receiptDetails,
        amountMinor: 3_000_001,
      }),
    ).rejects.toThrow('BANK_REFERENCE_ALREADY_RECORDED');
  });

  it('holds money from an unknown payer until an admin approves it', async () => {
    const workspace = await setUp();
    const { workspaceId, seller, admin, receiptDetails } = workspace;
    const orderId = await signedOrder(workspace);
    const receiptId = await seller.mutation(api.payments.receipts.record, {
      ...receiptDetails,
      payerName: 'Unrelated Exchange House',
    });
    const allocate = () =>
      seller.mutation(api.payments.receipts.allocate, {
        workspaceId,
        receiptId,
        orderId,
        expectedRevision: 2,
        amountMinor: 3_000_000,
        bankChargesMinor: 0,
      });
    const approval = {
      workspaceId,
      receiptId,
      reason: 'Buyer confirmed its sister company by phone',
    };

    await expect(allocate()).rejects.toThrow('PAYER_NOT_EXPECTED');
    await expect(
      seller.mutation(api.payments.receipts.approvePayer, approval),
    ).rejects.toThrow('FORBIDDEN');
    await admin.mutation(api.payments.receipts.approvePayer, approval);
    await expect(allocate()).resolves.toBeDefined();
  });

  it('accepts a letter of credit payment from the named bank', async () => {
    const { workspaceId, seller, createOrder, receiptDetails } = await setUp();
    const orderId = await createOrder('PI-LC-1', 'letterOfCreditAtSight');
    await seller.mutation(api.payments.orders.recordLetterOfCredit, {
      workspaceId,
      orderId,
      expectedRevision: 1,
      letterOfCredit: LETTER_OF_CREDIT,
    });
    const receiptId = await seller.mutation(api.payments.receipts.record, {
      ...receiptDetails,
      payerName: 'EXAMPLE TRADE BANK',
      amountMinor: 10_000_000,
    });

    await expect(
      seller.mutation(api.payments.receipts.allocate, {
        workspaceId,
        receiptId,
        orderId,
        expectedRevision: 2,
        amountMinor: 10_000_000,
        bankChargesMinor: 0,
      }),
    ).resolves.toBeDefined();
  });

  it('splits one transfer over two orders and keeps the rest as credit', async () => {
    const workspace = await setUp();
    const { workspaceId, seller, receiptDetails } = workspace;
    const firstOrderId = await signedOrder(workspace, 'PI-1');
    const secondOrderId = await signedOrder(workspace, 'PI-2');
    const receiptId = await seller.mutation(api.payments.receipts.record, {
      ...receiptDetails,
      amountMinor: 6_500_000,
    });
    const allocate = (orderId: typeof firstOrderId, amountMinor: number) =>
      seller.mutation(api.payments.receipts.allocate, {
        workspaceId,
        receiptId,
        orderId,
        expectedRevision: 2,
        amountMinor,
        bankChargesMinor: 0,
      });

    await allocate(firstOrderId, 3_000_000);
    await expect(allocate(secondOrderId, 3_500_001)).rejects.toThrow(
      'MORE_THAN_RECEIVED',
    );
    await allocate(secondOrderId, 3_000_000);

    expect(
      await seller.query(api.payments.receipts.listUnallocated, {
        workspaceId,
      }),
    ).toMatchObject({ receipts: [{ unallocatedMinor: 500_000 }] });
    expect(
      await seller.query(api.payments.orders.listOpen, {
        workspaceId,
        asOfDate: '2026-01-10',
      }),
    ).toMatchObject({
      totalsByCurrency: {
        USD: { outstandingMinor: 14_000_000, noDueDateYetMinor: 14_000_000 },
      },
    });
  });

  it('refuses too much money, high bank charges and stale screens', async () => {
    const workspace = await setUp();
    const { workspaceId, seller, receiptDetails } = workspace;
    const orderId = await signedOrder(workspace);
    const receiptId = await seller.mutation(api.payments.receipts.record, {
      ...receiptDetails,
      amountMinor: 20_000_000,
    });
    const allocate = (changes: {
      amountMinor?: number;
      bankChargesMinor?: number;
      expectedRevision?: number;
    }) =>
      seller.mutation(api.payments.receipts.allocate, {
        workspaceId,
        receiptId,
        orderId,
        expectedRevision: 2,
        amountMinor: 3_000_000,
        bankChargesMinor: 0,
        ...changes,
      });

    await expect(allocate({ amountMinor: 10_000_001 })).rejects.toThrow(
      'MORE_THAN_ORDER_OWES',
    );
    await expect(allocate({ bankChargesMinor: 6_001 })).rejects.toThrow(
      'BANK_CHARGES_TOO_HIGH',
    );
    await expect(allocate({ expectedRevision: 1 })).rejects.toThrow(
      'ORDER_CHANGED',
    );
  });

  it('lets only an admin override a closed gate, with a recorded reason', async () => {
    const workspace = await setUp();
    const { workspaceId, seller, admin, readOrder } = workspace;
    const orderId = await signedOrder(workspace);
    const override = {
      workspaceId,
      orderId,
      expectedRevision: 2,
      milestone: 'productionStarted' as const,
      date: '2026-01-06',
      overrideReason: 'Long-standing buyer, transfer slip received',
    };

    await expect(
      seller.mutation(api.payments.orders.recordMilestone, override),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      admin.mutation(api.payments.orders.recordMilestone, {
        ...override,
        overrideReason: ' ',
      }),
    ).rejects.toThrow('INVALID_TEXT');
    await admin.mutation(api.payments.orders.recordMilestone, override);

    const { events } = await readOrder(orderId);
    expect(events[0]?.kind).toBe('milestoneOverridden');
    expect(events[0]?.detail).toContain('transfer slip received');
  });

  it('cancels an order only after its money is moved off it', async () => {
    const workspace = await setUp();
    const { workspaceId, seller, admin, receiptDetails, readOrder } = workspace;
    const orderId = await signedOrder(workspace);
    const receiptId = await seller.mutation(
      api.payments.receipts.record,
      receiptDetails,
    );
    const allocationId = await seller.mutation(api.payments.receipts.allocate, {
      workspaceId,
      receiptId,
      orderId,
      expectedRevision: 2,
      amountMinor: 3_000_000,
      bankChargesMinor: 0,
    });
    const cancel = (expectedRevision: number) =>
      admin.mutation(api.payments.orders.cancel, {
        workspaceId,
        orderId,
        expectedRevision,
        reason: 'Buyer withdrew',
      });

    await expect(cancel(3)).rejects.toThrow('ORDER_STILL_HOLDS_MONEY');
    await expect(
      admin.mutation(api.payments.receipts.voidReceipt, {
        workspaceId,
        receiptId,
        reason: 'Typed wrong',
      }),
    ).rejects.toThrow('RECEIPT_STILL_ALLOCATED');
    await admin.mutation(api.payments.receipts.reverseAllocation, {
      workspaceId,
      allocationId,
      expectedRevision: 3,
      reason: 'Order cancelled',
    });
    await cancel(4);

    expect((await readOrder(orderId)).order.status).toBe('cancelled');
    expect(
      await seller.query(api.payments.receipts.listUnallocated, {
        workspaceId,
      }),
    ).toMatchObject({ receipts: [{ unallocatedMinor: 3_000_000 }] });
  });

  it('hides all payment data from people outside the workspace', async () => {
    const workspace = await setUp();
    const { workspaceId, outsider, receiptDetails } = workspace;
    const orderId = await signedOrder(workspace);
    const otherWorkspaceId = await outsider.mutation(api.workspaces.create, {
      name: 'Other',
    });

    await expect(
      outsider.query(api.payments.orders.listOpen, {
        workspaceId,
        asOfDate: '2026-01-10',
      }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      outsider.mutation(api.payments.receipts.record, receiptDetails),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      outsider.query(api.payments.orders.get, {
        workspaceId: otherWorkspaceId,
        orderId,
        asOfDate: '2026-01-10',
      }),
    ).rejects.toThrow('ORDER_NOT_FOUND');
  });

  it('rejects impossible and future dates and steps out of order', async () => {
    const workspace = await setUp();
    const { workspaceId, seller } = workspace;
    const orderId = await signedOrder(workspace);
    const record = (
      milestone: 'goodsReady' | 'documentsPresented',
      date: string,
    ) =>
      seller.mutation(api.payments.orders.recordMilestone, {
        workspaceId,
        orderId,
        expectedRevision: 2,
        milestone,
        date,
      });

    await expect(record('goodsReady', '2026-02-30')).rejects.toThrow(
      'INVALID_DATE',
    );
    await expect(record('goodsReady', '2999-01-01')).rejects.toThrow(
      'DATE_IN_FUTURE',
    );
    await expect(record('goodsReady', '2026-01-04')).rejects.toThrow(
      'MILESTONE_OUT_OF_ORDER',
    );
    await expect(record('documentsPresented', '2026-01-09')).rejects.toThrow(
      'MILESTONE_OUT_OF_ORDER',
    );
  });
});
