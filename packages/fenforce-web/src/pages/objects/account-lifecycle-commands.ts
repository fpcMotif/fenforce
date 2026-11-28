import { Command, UiSchema } from '@effect/ui';
import { Effect, Schema } from 'effect';
import {
  AccountFailureCodeSchema,
  AccountLifecycleResultSchema,
} from '../../domain/account.ts';
import { AccountService } from '../../services/account-service.ts';

export const LifecycleAccountOutcome = UiSchema.TaggedEnum({
  Succeeded: { result: AccountLifecycleResultSchema },
  Failed: { code: AccountFailureCodeSchema },
});

export const toLifecycleOutcome = <
  TError extends { readonly code: typeof AccountFailureCodeSchema.Type },
>(
  effect: Effect.Effect<typeof AccountLifecycleResultSchema.Type, TError>,
) =>
  effect.pipe(
    Effect.match({
      onSuccess: (result) => LifecycleAccountOutcome.Succeeded({ result }),
      onFailure: (failure) =>
        LifecycleAccountOutcome.Failed({ code: failure.code }),
    }),
  );

export class TrashAccountCommand extends Command.Service<TrashAccountCommand>()(
  'fenforce-web/TrashAccount',
  {
    args: {
      workspaceId: Schema.String,
      companyId: Schema.String,
      expectedRevision: Schema.Finite,
    },
    success: LifecycleAccountOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildTrashAccountLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, companyId, expectedRevision }) =>
        toLifecycleOutcome(
          accounts.trash({ workspaceId, companyId, expectedRevision }),
        );
    }),
  );
}

export class RestoreAccountCommand extends Command.Service<RestoreAccountCommand>()(
  'fenforce-web/RestoreAccount',
  {
    args: {
      workspaceId: Schema.String,
      companyId: Schema.String,
      expectedRevision: Schema.Finite,
    },
    success: LifecycleAccountOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildRestoreAccountLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, companyId, expectedRevision }) =>
        toLifecycleOutcome(
          accounts.restore({ workspaceId, companyId, expectedRevision }),
        );
    }),
  );
}
