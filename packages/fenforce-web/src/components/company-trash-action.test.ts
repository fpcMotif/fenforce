// traits-ignore-file represent-missing-lookups-explicitly: Test harness mirrors nullable errorCode props at the component boundary.
import { describe, expect, itEffect } from '#testing/effect-test';
import { Command, UiSchema } from '@effect/ui';
import { Html } from '@effect/ui/html';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { ConvexError } from 'convex/values';
import {
  Deferred,
  Effect,
  Function as Fn,
  Layer,
  Option,
  Schema,
} from 'effect';
import { AccountFailureCodeSchema } from '../domain/account.ts';
import {
  LifecycleAccountOutcome,
  TrashAccountCommand,
} from '../pages/objects/account-lifecycle-commands.ts';
import { AccountService } from '../services/account-service.ts';
import type { ConvexArgs } from '../services/convex-client-service.ts';
import { ConvexClientService } from '../services/convex-client-service.ts';
import { CompanyTrashAction } from './company-trash-action.ts';

const VirtualRefNodeSchema = Schema.Struct({
  tag: Schema.String,
  children: Schema.optional(
    Schema.Array(
      Schema.Struct({
        text: Schema.optional(Schema.String),
      }),
    ),
  ),
});

const readFocusedTarget = (element: Element): string => {
  const domText = element.textContent?.trim() ?? '';

  if (domText !== '') {
    return domText;
  }

  const virtual = Option.getOrUndefined(
    Schema.decodeUnknownOption(VirtualRefNodeSchema)(element),
  );

  if (virtual === undefined) {
    return element.tagName;
  }

  const label = (virtual.children ?? [])
    .map((child) => child.text ?? '')
    .join(' ')
    .trim();

  return label === '' ? virtual.tag : label;
};

const HarnessMessage = UiSchema.TaggedEnum({
  BumpedRevision: { revision: Schema.Finite },
  RequestedTrash: { expectedRevision: Schema.Finite },
  CancelledTrash: {},
  ReceivedOutcome: { outcome: LifecycleAccountOutcome },
});

const TrashHarness = Html.component({
  name: 'TrashHarness',
  props: Schema.Struct({
    connected: Schema.Boolean,
  }),
  model: Schema.Struct({
    revision: Schema.Finite,
    pending: Schema.Boolean,
    errorCode: Schema.NullOr(AccountFailureCodeSchema),
    completedCount: Schema.Finite,
    changedCount: Schema.Finite,
  }),
  message: HarnessMessage,
}).make({
  init: () => ({
    revision: 2,
    pending: false,
    errorCode: null,
    completedCount: 0,
    changedCount: 0,
  }),
  update: {
    BumpedRevision: ($, { revision }) => $.evolve({ revision }),
    CancelledTrash: ($) => $.evolve({ errorCode: null }),
    RequestedTrash: ($, { expectedRevision }) =>
      $.evolve({ pending: true, errorCode: null }).run(
        TrashAccountCommand.make({
          workspaceId: 'ws-1',
          companyId: 'comp-1',
          expectedRevision,
        }).pipe(
          Command.map((outcome) => HarnessMessage.ReceivedOutcome({ outcome })),
        ),
      ),
    ReceivedOutcome: ($, { outcome }) =>
      LifecycleAccountOutcome.match(outcome, {
        Succeeded: () =>
          $.evolve({
            pending: false,
            errorCode: null,
            completedCount: $.model.completedCount + 1,
          }),
        Failed: ({ code }) =>
          $.evolve({
            pending: false,
            errorCode: code,
            changedCount:
              code === 'COMPANY_CHANGED'
                ? $.model.changedCount + 1
                : $.model.changedCount,
          }),
      }),
  },
  view: (h, model) =>
    h.div.children(
      h.button
        .attr('type', 'button')
        .on('click', HarnessMessage.BumpedRevision({ revision: 3 }))
        .children('Simulate revision 3'),
      CompanyTrashAction(h, {
        props: {
          locale: 'en',
          revision: model.revision,
          connected: h.props.connected,
          pending: model.pending,
          errorCode: model.errorCode,
        },
        onEmit: {
          RequestedTrash: ({ expectedRevision }) =>
            HarnessMessage.RequestedTrash({ expectedRevision }),
          CancelledTrash: () => HarnessMessage.CancelledTrash(),
        },
      }),
      h.p
        .attr('data-testid', 'trash-summary')
        .children(
          `completed:${String(model.completedCount)}|changed:${String(model.changedCount)}`,
        ),
    ),
});

const makeTrashEnv = (options: {
  readonly trashEffect: (
    args: ConvexArgs,
  ) => Effect.Effect<
    { revision: number; changed: boolean },
    ConvexError<string>
  >;
  readonly initiallyConnected?: boolean;
}) => {
  const mutations: ConvexArgs[] = [];
  const focusedTargets: string[] = [];

  const convex = ConvexClientService.makeMemory({
    initiallyConnected: options.initiallyConnected ?? true,
    mutation: (_name, args) => {
      mutations.push(args);

      return options.trashEffect(args);
    },
  });

  const spyHost = Layer.succeed(Html.Host, {
    focus: (element) => {
      focusedTargets.push(readFocusedTarget(element));
    },
    blur: Fn.constVoid,
    scrollIntoView: Fn.constVoid,
    measure: () => ({
      x: 0,
      y: 0,
      width: 120,
      height: 36,
      top: 0,
      right: 120,
      bottom: 36,
      left: 0,
    }),
    select: Fn.constVoid,
    requestSubmit: () => false,
    showPicker: () => false,
  });

  const layer = TrashAccountCommand.layer.pipe(
    Layer.provideMerge(AccountService.layerLive),
    Layer.provideMerge(convex.layer),
    Layer.provideMerge(TestHost.layer()),
    Layer.provideMerge(spyHost),
  );

  return { mutations, focusedTargets, convex, layer };
};

describe('CompanyTrashAction', () => {
  itEffect(
    'captures revision on open, manages focus on confirm/cancel, and keeps stale trash alerts visible',
    () => {
      const env = makeTrashEnv({
        trashEffect: () => Effect.fail(new ConvexError('COMPANY_CHANGED')),
      });

      return Effect.gen(function* runStaleTrashTest() {
        const play = yield* HtmlPlay.make(TrashHarness, { connected: true });

        yield* play.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        expect(env.focusedTargets).toEqual(['Cancel']);

        yield* play.click(HtmlLocator.role('button', { name: 'Cancel' }));
        expect(env.focusedTargets.at(-1)).toContain('Move to trash');

        yield* play.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* play.click(
          HtmlLocator.role('button', { name: 'Simulate revision 3' }),
        );
        yield* play.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );

        expect(env.mutations).toHaveLength(1);
        expect(env.mutations[0]?.expectedRevision).toBe(2);
        yield* play
          .expect(
            Locator.text(
              'This company changed. Cancel and try again with the latest version.',
            ),
          )
          .toExist();
        yield* play.expect(Locator.text('completed:0|changed:1')).toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );

  itEffect(
    'shows offline reconnecting status until pending trash completes cleanly',
    () => {
      const gate = Deferred.makeUnsafe<{
        revision: number;
        changed: boolean;
      }>();

      const env = makeTrashEnv({
        initiallyConnected: false,
        trashEffect: () => Deferred.await(gate),
      });

      return Effect.gen(function* runOfflineTrash() {
        const play = yield* HtmlPlay.make(TrashHarness, { connected: false });

        yield* play.click(
          HtmlLocator.role('button', { name: 'Move to trash' }),
        );
        yield* play.click(
          HtmlLocator.role('button', { name: 'Confirm move to trash' }),
        );

        yield* play
          .expect(
            Locator.text(
              'Reconnecting… Your change will be confirmed when the connection returns.',
            ),
          )
          .toExist();

        yield* Deferred.succeed(gate, { revision: 3, changed: true });
        yield* Effect.yieldNow;
        yield* play.expect(Locator.text('completed:1|changed:0')).toExist();
      }).pipe(Effect.scoped, Effect.provide(env.layer));
    },
  );
});
