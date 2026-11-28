import { Command, UiSchema } from '@effect/ui';
import { Effect, Schema } from 'effect';
import {
  AccountFailureCodeSchema,
  AccountIndustrySchema,
} from '../../domain/account.ts';
import { AccountService } from '../../services/account-service.ts';

export const UpdateAccountOutcome = UiSchema.TaggedEnum({
  UpdatedAccount: {},
  UpdateAccountFailed: { code: AccountFailureCodeSchema },
});

export class UpdateAccountCommand extends Command.Service<UpdateAccountCommand>()(
  'fenforce-web/UpdateAccount',
  {
    args: {
      workspaceId: Schema.String,
      companyId: Schema.String,
      expectedRevision: Schema.Finite,
      name: Schema.String,
      industry: Schema.NullOr(AccountIndustrySchema),
      domainName: Schema.NullOr(Schema.String),
      accountOwnerId: Schema.NullOr(Schema.String),
    },
    success: UpdateAccountOutcome,
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildUpdateAccountLayer() {
      const accounts = yield* AccountService;

      return ({
        workspaceId,
        companyId,
        expectedRevision,
        name,
        industry,
        domainName,
        accountOwnerId,
      }) =>
        accounts
          .update({
            workspaceId,
            companyId,
            expectedRevision,
            name,
            industry,
            domainName,
            accountOwnerId,
          })
          .pipe(
            Effect.match({
              onSuccess: () => UpdateAccountOutcome.UpdatedAccount(),
              onFailure: (failure) =>
                UpdateAccountOutcome.UpdateAccountFailed({
                  code: failure.code,
                }),
            }),
          );
    }),
  );
}
