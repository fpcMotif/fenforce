import { defineTable } from 'convex/server';

import {
  shipmentEventFields,
  shipmentFields,
  shippingOrderFields,
} from './shipmentContract';

export const shipmentTables = {
  shippingOrders: defineTable(shippingOrderFields)
    .index('by_projectId_and_releaseReference', [
      'projectId',
      'releaseReference',
    ])
    .index('by_accountId', ['accountId']),
  shipments: defineTable(shipmentFields)
    .index('by_shippingOrderId', ['shippingOrderId'])
    .index('by_workspaceId_and_status', ['workspaceId', 'status']),
  shipmentEvents: defineTable(shipmentEventFields)
    .index('by_shipmentId', ['shipmentId'])
    .index('by_workspaceId_and_actorId_and_operationId', [
      'workspaceId',
      'actorId',
      'operationId',
    ]),
};
