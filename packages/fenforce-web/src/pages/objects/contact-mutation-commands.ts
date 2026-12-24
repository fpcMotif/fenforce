import { Command, UiSchema } from '@effect/ui';
import { Effect, Layer, Schema } from 'effect';
import { ContactFailureCodeSchema } from '../../domain/contact.ts';
import { ContactService } from '../../services/contact-service.ts';
import { ListContactsCommand } from './contact-list-commands.ts';

export const CreateContactOutcome = UiSchema.TaggedEnum({
  CreatedContact: { contactId: Schema.String },
  CreateContactFailed: { code: ContactFailureCodeSchema },
});

export const UpdateContactOutcome = UiSchema.TaggedEnum({
  UpdatedContact: {},
  UpdateContactFailed: { code: ContactFailureCodeSchema },
});

export class CreateContactCommand extends Command.Service<CreateContactCommand>()(
  'fenforce-web/CreateContact',
  {
    args: {
      workspaceId: Schema.String,
      accountId: Schema.String,
      lastName: Schema.String,
      email: Schema.NullOr(Schema.String),
    },
    success: CreateContactOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildCreateContactLayer() {
      const contacts = yield* ContactService;

      return ({ workspaceId, accountId, lastName, email }) =>
        contacts
          .create({
            workspaceId,
            accountId,
            lastName,
            email,
          })
          .pipe(
            Effect.match({
              onSuccess: (contactId) =>
                CreateContactOutcome.CreatedContact({ contactId }),
              onFailure: (failure) =>
                CreateContactOutcome.CreateContactFailed({
                  code: failure.code,
                }),
            }),
          );
    }),
  );
}

export class UpdateContactCommand extends Command.Service<UpdateContactCommand>()(
  'fenforce-web/UpdateContact',
  {
    args: {
      workspaceId: Schema.String,
      contactId: Schema.String,
      expectedRevision: Schema.Finite,
      accountId: Schema.optional(Schema.String),
      lastName: Schema.String,
      email: Schema.NullOr(Schema.String),
    },
    success: UpdateContactOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildUpdateContactLayer() {
      const contacts = yield* ContactService;

      return ({
        workspaceId,
        contactId,
        expectedRevision,
        accountId,
        lastName,
        email,
      }) =>
        contacts
          .update(
            accountId === undefined
              ? {
                  workspaceId,
                  contactId,
                  expectedRevision,
                  lastName,
                  email,
                }
              : {
                  workspaceId,
                  contactId,
                  expectedRevision,
                  accountId,
                  lastName,
                  email,
                },
          )
          .pipe(
            Effect.match({
              onSuccess: () => UpdateContactOutcome.UpdatedContact(),
              onFailure: (failure) =>
                UpdateContactOutcome.UpdateContactFailed({
                  code: failure.code,
                }),
            }),
          );
    }),
  );
}

export const ContactCommandsLayer = Layer.mergeAll(
  ListContactsCommand.layer,
  CreateContactCommand.layer,
  UpdateContactCommand.layer,
);
