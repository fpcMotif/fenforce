import { Command, UiSchema } from '@effect/ui';
import { Effect, Option, Schema } from 'effect';
import { AccountViewListPageSchema } from '../../domain/account-query.ts';
import { AccountViewService } from '../../services/account-view-service.ts';

export const ListAccountViewsOutcome = UiSchema.TaggedEnum({
  ListedViews: {
    page: AccountViewListPageSchema,
    append: Schema.Boolean,
    requestId: Schema.Finite,
  },
  ListViewsFailed: {
    requestId: Schema.Finite,
  },
});

export class ListAccountViewsCommand extends Command.Service<ListAccountViewsCommand>()(
  'fenforce-web/ListAccountViews',
  {
    args: {
      workspaceId: Schema.String,
      cursor: Schema.NullOr(Schema.String),
      append: Schema.Boolean,
      requestId: Schema.Finite,
    },
    success: ListAccountViewsOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildListViewsLayer() {
      const views = yield* AccountViewService;

      return ({ workspaceId, cursor, append, requestId }) =>
        views
          .list({
            workspaceId,
            cursor: Option.fromNullishOr(cursor),
          })
          .pipe(
            Effect.match({
              onSuccess: (page) =>
                ListAccountViewsOutcome.ListedViews({
                  page,
                  append,
                  requestId,
                }),
              onFailure: () =>
                ListAccountViewsOutcome.ListViewsFailed({ requestId }),
            }),
          );
    }),
  );
}
