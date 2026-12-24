import { Command, UiSchema } from '@effect/ui';
import { Effect, Option, Schema } from 'effect';
import { AccountHistoryPageSchema } from '../../domain/account.ts';
import { ContactSummaryPageSchema } from '../../domain/contact-summary.ts';
import { AccountService } from '../../services/account-service.ts';

export const LoadAccountHistoryOutcome = UiSchema.TaggedEnum({
  LoadedHistory: {
    page: AccountHistoryPageSchema,
    append: Schema.Boolean,
    requestId: Schema.Finite,
  },
  LoadHistoryFailed: {
    requestId: Schema.Finite,
  },
});

export const LoadLinkedContactsOutcome = UiSchema.TaggedEnum({
  LoadedContacts: {
    page: ContactSummaryPageSchema,
    append: Schema.Boolean,
    requestId: Schema.Finite,
  },
  LoadContactsFailed: {
    requestId: Schema.Finite,
  },
});

export class LoadAccountHistoryCommand extends Command.Service<LoadAccountHistoryCommand>()(
  'fenforce-web/LoadAccountHistory',
  {
    args: {
      workspaceId: Schema.String,
      companyId: Schema.String,
      cursor: Schema.NullOr(Schema.String),
      append: Schema.Boolean,
      requestId: Schema.Finite,
    },
    success: LoadAccountHistoryOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildLoadHistoryLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, companyId, cursor, append, requestId }) =>
        accounts
          .history({
            workspaceId,
            companyId,
            cursor: Option.fromNullishOr(cursor),
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                LoadAccountHistoryOutcome.LoadedHistory({
                  page,
                  append,
                  requestId,
                }),
              onFailure: () =>
                LoadAccountHistoryOutcome.LoadHistoryFailed({ requestId }),
            }),
          );
    }),
  );
}

export class LoadLinkedContactsCommand extends Command.Service<LoadLinkedContactsCommand>()(
  'fenforce-web/LoadLinkedContacts',
  {
    args: {
      workspaceId: Schema.String,
      companyId: Schema.String,
      cursor: Schema.NullOr(Schema.String),
      append: Schema.Boolean,
      requestId: Schema.Finite,
    },
    success: LoadLinkedContactsOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildLoadContactsLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, companyId, cursor, append, requestId }) =>
        accounts
          .listLinkedContacts({
            workspaceId,
            companyId,
            cursor: Option.fromNullishOr(cursor),
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                LoadLinkedContactsOutcome.LoadedContacts({
                  page,
                  append,
                  requestId,
                }),
              onFailure: () =>
                LoadLinkedContactsOutcome.LoadContactsFailed({ requestId }),
            }),
          );
    }),
  );
}
