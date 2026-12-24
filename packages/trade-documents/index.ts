import { z } from 'zod';

import {
  checkRequestSchema,
  shipmentSchema,
  tradeDocumentSchema,
} from './lib/schema';

export { checkDocuments, RULE_IDS, type CheckReport } from './lib/check';
export type { Finding, UncheckedField } from './lib/finding';
export {
  generateDocuments,
  type GeneratedDocuments,
  type GenerateOptions,
} from './lib/generate';
export { renderDocument } from './lib/render';
export type {
  CheckRequestInput,
  DocumentKind,
  ShipmentInput,
  TradeDocument,
} from './lib/schema';

const describeInput = (schema: z.ZodType) =>
  z.toJSONSchema(schema, { io: 'input' });

// Agent tools and form builders read these instead of keeping their own copy of the fields.
export const shipmentJsonSchema = describeInput(shipmentSchema);
export const tradeDocumentJsonSchema = describeInput(tradeDocumentSchema);
export const checkRequestJsonSchema = describeInput(checkRequestSchema);
