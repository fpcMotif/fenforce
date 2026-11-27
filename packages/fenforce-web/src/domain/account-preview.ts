import { Schema } from 'effect';

export const AccountPreviewRowSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  domain: Schema.String,
  ownerName: Schema.String,
  pipelineAmount: Schema.Finite,
  updatedAtIso: Schema.String,
});

export type AccountPreviewRow = typeof AccountPreviewRowSchema.Type;

export const ACCOUNT_PROOF_ROWS: readonly AccountPreviewRow[] = [
  {
    id: 'acc-northwind',
    name: 'Northwind Industrial',
    domain: 'northwind.example.com',
    ownerName: 'Lin Wei',
    pipelineAmount: 185_000,
    updatedAtIso: '2026-10-15T12:00:00Z',
  },
  {
    id: 'acc-solaris',
    name: 'Solaris Precision',
    domain: 'solaris.example.com',
    ownerName: 'Chen Ming',
    pipelineAmount: 94_000,
    updatedAtIso: '2026-10-14T08:30:00Z',
  },
];
