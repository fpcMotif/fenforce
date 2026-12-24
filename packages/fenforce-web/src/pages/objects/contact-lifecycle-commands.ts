import { Command, UiSchema } from '@effect/ui';
import { Effect, Schema } from 'effect';
import {
  ContactFailureCodeSchema,
  ContactLifecycleResultSchema,
} from '../../domain/contact.ts';
import { ContactService } from '../../services/contact-service.ts';

export const LifecycleContactOutcome = UiSchema.TaggedEnum({
  Succeeded: { result: ContactLifecycleResultSchema },
  Failed: { code: ContactFailureCodeSchema },
});

const toLifecycleContactOutcome = <
  TError extends { readonly code: typeof ContactFailureCodeSchema.Type },
>(
  effect: Effect.Effect<typeof ContactLifecycleResultSchema.Type, TError>,
) =>
  effect.pipe(
    Effect.match({
      onSuccess: (result) => LifecycleContactOutcome.Succeeded({ result }),
      onFailure: (failure) =>
        LifecycleContactOutcome.Failed({ code: failure.code }),
    }),
  );

export class TrashContactCommand extends Command.Service<TrashContactCommand>()(
  'fenforce-web/TrashContact',
  {
    args: {
      workspaceId: Schema.String,
      contactId: Schema.String,
      expectedRevision: Schema.Finite,
    },
    success: LifecycleContactOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildTrashContactLayer() {
      const contacts = yield* ContactService;

      return ({ workspaceId, contactId, expectedRevision }) =>
        toLifecycleContactOutcome(
          contacts.trash({ workspaceId, contactId, expectedRevision }),
        );
    }),
  );
}

export class RestoreContactCommand extends Command.Service<RestoreContactCommand>()(
  'fenforce-web/RestoreContact',
  {
    args: {
      workspaceId: Schema.String,
      contactId: Schema.String,
      expectedRevision: Schema.Finite,
    },
    success: LifecycleContactOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildRestoreContactLayer() {
      const contacts = yield* ContactService;

      return ({ workspaceId, contactId, expectedRevision }) =>
        toLifecycleContactOutcome(
          contacts.restore({ workspaceId, contactId, expectedRevision }),
        );
    }),
  );
}
