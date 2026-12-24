import { Command, UiSchema } from '@effect/ui';
import { Effect, Layer, Schema } from 'effect';
import {
  AccountFailureCodeSchema,
  AccountIndustrySchema,
} from '../../domain/account.ts';
import { AccountService } from '../../services/account-service.ts';
import {
  ListAccountsCommand,
  ListEligibleOwnersCommand,
} from './account-list-commands.ts';
import { UpdateAccountCommand } from './account-update-command.ts';

export const CreateAccountOutcome = UiSchema.TaggedEnum({
  CreatedAccount: { companyId: Schema.String },
  CreateAccountFailed: { code: AccountFailureCodeSchema },
});

export class CreateAccountCommand extends Command.Service<CreateAccountCommand>()(
  'fenforce-web/CreateAccount',
  {
    args: {
      workspaceId: Schema.String,
      name: Schema.String,
      industry: Schema.NullOr(AccountIndustrySchema),
      domainName: Schema.NullOr(Schema.String),
      accountOwnerId: Schema.NullOr(Schema.String),
    },
    success: CreateAccountOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildCreateAccountLayer() {
      const accounts = yield* AccountService;

      return ({ workspaceId, name, industry, domainName, accountOwnerId }) =>
        accounts
          .create({
            workspaceId,
            name,
            industry,
            domainName,
            accountOwnerId,
          })
          .pipe(
            Effect.match({
              onSuccess: (companyId) =>
                CreateAccountOutcome.CreatedAccount({ companyId }),
              onFailure: (failure) =>
                CreateAccountOutcome.CreateAccountFailed({
                  code: failure.code,
                }),
            }),
          );
    }),
  );
}

export const AccountCommandsLayer = Layer.mergeAll(
  ListAccountsCommand.layer,
  ListEligibleOwnersCommand.layer,
  CreateAccountCommand.layer,
  UpdateAccountCommand.layer,
);
