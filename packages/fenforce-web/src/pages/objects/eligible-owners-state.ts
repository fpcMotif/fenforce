// traits-ignore-file evolve-model-fields: Returns partial owner-state field patches consumed by $.evolve in host components.
import { Command, Subscription, UiSchema } from '@effect/ui';
import { Schema, Stream } from 'effect';
import type { EligibleOwner } from '../../domain/account.ts';
import { mergeById } from '../../domain/convex-page.ts';
import type { MembershipRole } from '../../domain/workspace.ts';
import {
  ListEligibleOwnersCommand,
  ListEligibleOwnersOutcome,
} from './account-list-commands.ts';

export type EligibleOwnersState = {
  readonly owners: readonly EligibleOwner[];
  readonly ownersIsDone: boolean;
  readonly ownersCursor: string | null;
  readonly ownersLoading: boolean;
  readonly ownersLoadingMore: boolean;
  readonly ownersRequestId: number;
};

export const INITIAL_ELIGIBLE_OWNERS_STATE: EligibleOwnersState = {
  owners: [],
  ownersIsDone: true,
  ownersCursor: null,
  ownersLoading: false,
  ownersLoadingMore: false,
  ownersRequestId: 1,
};

const issueListOwners = <TMessage>(
  workspaceId: string,
  cursor: string | null,
  append: boolean,
  requestId: number,
  mapOutcome: (outcome: typeof ListEligibleOwnersOutcome.Type) => TMessage,
) =>
  ListEligibleOwnersCommand.make({
    workspaceId,
    cursor,
    append,
    requestId,
  }).pipe(Command.map(mapOutcome));

export const subscribeOwnersScope = <TMessage>(
  subscriptionName: string,
  workspaceId: string,
  role: MembershipRole,
  mapRequest: (input: {
    readonly workspaceId: string;
    readonly reset: boolean;
    readonly enabled: boolean;
  }) => TMessage,
) => {
  const enabled = role === 'manager';

  return Subscription.make(
    subscriptionName,
    `${workspaceId}|${String(enabled)}`,
    () => Stream.succeed(mapRequest({ workspaceId, reset: true, enabled })),
  );
};

type OwnersCommand<TMessage> = ReturnType<typeof issueListOwners<TMessage>>;

export const handleOwnersRequest = <TMessage>(
  model: EligibleOwnersState,
  input: {
    readonly workspaceId: string;
    readonly reset: boolean;
    readonly enabled: boolean;
  },
  mapOutcome: (outcome: typeof ListEligibleOwnersOutcome.Type) => TMessage,
) => {
  const emptyCommands: readonly OwnersCommand<TMessage>[] = [];

  if (!input.reset) {
    if (
      !input.enabled ||
      model.ownersIsDone ||
      model.ownersCursor === null ||
      model.ownersLoadingMore
    ) {
      return { fields: {}, commands: emptyCommands };
    }

    const requestId = model.ownersRequestId + 1;

    return {
      fields: {
        ownersLoadingMore: true,
        ownersRequestId: requestId,
      },
      commands: [
        issueListOwners(
          input.workspaceId,
          model.ownersCursor,
          true,
          requestId,
          mapOutcome,
        ),
      ],
    };
  }

  const requestId = model.ownersRequestId + 1;

  if (!input.enabled) {
    return {
      fields: {
        ...INITIAL_ELIGIBLE_OWNERS_STATE,
        ownersRequestId: requestId,
      },
      commands: emptyCommands,
    };
  }

  return {
    fields: {
      ...INITIAL_ELIGIBLE_OWNERS_STATE,
      ownersLoading: true,
      ownersRequestId: requestId,
    },
    commands: [
      issueListOwners(input.workspaceId, null, false, requestId, mapOutcome),
    ],
  };
};

export const handleOwnersCommandOutcome = (
  model: EligibleOwnersState,
  outcome: typeof ListEligibleOwnersOutcome.Type,
): Partial<EligibleOwnersState> => {
  if (outcome.requestId !== model.ownersRequestId) {
    return {};
  }

  return ListEligibleOwnersOutcome.match(outcome, {
    ListedOwners: ({ page, append }) => ({
      owners: append
        ? mergeById(model.owners, page.items, (owner) => owner.memberId)
        : [...page.items],
      ownersIsDone: page.isDone,
      ownersCursor: page.isDone ? null : page.continueCursor,
      ownersLoading: false,
      ownersLoadingMore: false,
    }),
    ListOwnersFailed: () => ({
      ownersLoading: false,
      ownersLoadingMore: false,
    }),
  });
};

export const EligibleOwnersEvent = UiSchema.TaggedEnum({
  Requested: {
    workspaceId: Schema.String,
    reset: Schema.Boolean,
    enabled: Schema.Boolean,
  },
  ReceivedOutcome: {
    outcome: ListEligibleOwnersOutcome,
  },
});

export type EligibleOwnersEventValue = typeof EligibleOwnersEvent.Type;

export const handleOwnersEvent = <TMessage>(
  model: EligibleOwnersState,
  event: EligibleOwnersEventValue,
  mapEvent: (event: EligibleOwnersEventValue) => TMessage,
) => {
  const emptyCommands: readonly OwnersCommand<TMessage>[] = [];

  return EligibleOwnersEvent.match(event, {
    Requested: (input) =>
      handleOwnersRequest(model, input, (outcome) =>
        mapEvent(EligibleOwnersEvent.ReceivedOutcome({ outcome })),
      ),
    ReceivedOutcome: ({ outcome }) => ({
      fields: handleOwnersCommandOutcome(model, outcome),
      commands: emptyCommands,
    }),
  });
};
