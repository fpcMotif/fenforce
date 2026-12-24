import { Command, UiSchema } from '@effect/ui';
import { Effect, Option, Schema } from 'effect';
import {
  ContactHistoryPageSchema,
  ContactListPageSchema,
} from '../../domain/contact.ts';
import { ContactService } from '../../services/contact-service.ts';

export const LoadContactHistoryOutcome = UiSchema.TaggedEnum({
  LoadedHistory: {
    page: ContactHistoryPageSchema,
    append: Schema.Boolean,
    requestId: Schema.Finite,
  },
  LoadHistoryFailed: {
    requestId: Schema.Finite,
  },
});

export const LoadMoreTrashedContactsOutcome = UiSchema.TaggedEnum({
  LoadedTrashPage: {
    page: ContactListPageSchema,
    requestId: Schema.Finite,
  },
  LoadTrashFailed: {
    requestId: Schema.Finite,
  },
});

export class LoadContactHistoryCommand extends Command.Service<LoadContactHistoryCommand>()(
  'fenforce-web/LoadContactHistory',
  {
    args: {
      workspaceId: Schema.String,
      contactId: Schema.String,
      cursor: Schema.NullOr(Schema.String),
      append: Schema.Boolean,
      requestId: Schema.Finite,
    },
    success: LoadContactHistoryOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildLoadContactHistoryLayer() {
      const contacts = yield* ContactService;

      return ({ workspaceId, contactId, cursor, append, requestId }) =>
        contacts
          .history({
            workspaceId,
            contactId,
            cursor: Option.fromNullishOr(cursor),
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                LoadContactHistoryOutcome.LoadedHistory({
                  page,
                  append,
                  requestId,
                }),
              onFailure: () =>
                LoadContactHistoryOutcome.LoadHistoryFailed({ requestId }),
            }),
          );
    }),
  );
}

export class LoadMoreTrashedContactsCommand extends Command.Service<LoadMoreTrashedContactsCommand>()(
  'fenforce-web/LoadMoreTrashedContacts',
  {
    args: {
      workspaceId: Schema.String,
      cursor: Schema.String,
      requestId: Schema.Finite,
    },
    success: LoadMoreTrashedContactsOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildLoadMoreTrashedContactsLayer() {
      const contacts = yield* ContactService;

      return ({ workspaceId, cursor, requestId }) =>
        contacts
          .listTrash({
            workspaceId,
            cursor: Option.some(cursor),
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                LoadMoreTrashedContactsOutcome.LoadedTrashPage({
                  page,
                  requestId,
                }),
              onFailure: () =>
                LoadMoreTrashedContactsOutcome.LoadTrashFailed({ requestId }),
            }),
          );
    }),
  );
}
