import { Command, UiSchema } from '@effect/ui';
import { Effect, Option, Schema } from 'effect';
import { ContactListPageSchema } from '../../domain/contact.ts';
import { ContactListQuerySchema } from '../../domain/contact-query.ts';
import { ContactService } from '../../services/contact-service.ts';

export const ListContactsOutcome = UiSchema.TaggedEnum({
  ListedContacts: {
    page: ContactListPageSchema,
    append: Schema.Boolean,
    requestId: Schema.Finite,
  },
  AccountFilterUnavailable: {
    accountId: Schema.String,
    requestId: Schema.Finite,
  },
  ListContactsFailed: {
    requestId: Schema.Finite,
  },
});

export class ListContactsCommand extends Command.Service<ListContactsCommand>()(
  'fenforce-web/ListContacts',
  {
    args: {
      workspaceId: Schema.String,
      query: ContactListQuerySchema,
      cursor: Schema.NullOr(Schema.String),
      append: Schema.Boolean,
      numItems: Schema.Finite,
      requestId: Schema.Finite,
    },
    success: ListContactsOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildListContactsLayer() {
      const contacts = yield* ContactService;

      return ({ workspaceId, query, cursor, append, numItems, requestId }) =>
        contacts
          .list({
            workspaceId,
            query,
            cursor: Option.fromNullishOr(cursor),
            numItems,
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                ListContactsOutcome.ListedContacts({
                  page,
                  append,
                  requestId,
                }),
              onFailure: (failure) =>
                failure.code === 'ACCOUNT_FILTER_UNAVAILABLE' &&
                query.accountId !== null
                  ? ListContactsOutcome.AccountFilterUnavailable({
                      accountId: query.accountId,
                      requestId,
                    })
                  : ListContactsOutcome.ListContactsFailed({ requestId }),
            }),
          );
    }),
  );
}
