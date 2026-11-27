import { describe, expect, itEffect } from '#testing/effect-test';
import { HtmlLocator, HtmlPlay } from '@effect/ui/html/testing';
import { Locator, TestHost } from '@effect/ui/testing';
import { Effect, Layer } from 'effect';
import { NoopHtmlHost } from '#kit/noop-html-host';
import type { ConvexArgs } from '#services/convex-client-service';
import {
  ConvexClientService,
  ConvexRpcError,
} from '#services/convex-client-service';
import { WorkspaceService } from '#services/workspace-service';
import { EmptyWorkspaceGate } from '#workspace/empty-workspace-gate';
import { WorkspaceCommandsLayer } from '#workspace/workspace-commands';
import { WorkspaceLookupLayer } from '#workspace/workspace-lookup-command';

const makeEmptyGateEnv = (
  onMutation?: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<string, ConvexRpcError>,
) => {
  const convex = ConvexClientService.makeMemory({
    mutation: (name, args) =>
      onMutation ? onMutation(name, args) : Effect.succeed('ws-new-1'),
  });

  const workspaceLayer = WorkspaceService.layerLive.pipe(
    Layer.provideMerge(convex.layer),
  );

  const cmdLayers = Layer.mergeAll(
    WorkspaceCommandsLayer,
    WorkspaceLookupLayer,
  ).pipe(Layer.provideMerge(workspaceLayer));

  return Layer.mergeAll(cmdLayers, NoopHtmlHost).pipe(
    Layer.provideMerge(TestHost.layer()),
  );
};

describe('EmptyWorkspaceGate', () => {
  itEffect(
    'validates workspace name length between 1 and 120 characters',
    () => {
      const layer = makeEmptyGateEnv();

      return Effect.gen(function* runValidationTest() {
        const play = yield* HtmlPlay.make(EmptyWorkspaceGate, { locale: 'en' });

        yield* play.click(
          HtmlLocator.role('button', { name: 'Create workspace' }),
        );
        yield* play
          .expect(
            Locator.text(
              'Enter a workspace name between 1 and 120 characters.',
            ),
          )
          .toExist();

        yield* play.type(HtmlLocator.label('Workspace name'), 'a'.repeat(121));
        yield* play.click(
          HtmlLocator.role('button', { name: 'Create workspace' }),
        );
        yield* play
          .expect(
            Locator.text(
              'Enter a workspace name between 1 and 120 characters.',
            ),
          )
          .toExist();
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );

  itEffect(
    'creates workspace with chosen role and emits WorkspaceCreated',
    () =>
      Effect.gen(function* runCreateTest() {
        let submittedPayload = '';

        const layer = makeEmptyGateEnv((_name, args) => {
          submittedPayload = JSON.stringify(args);

          return Effect.succeed('ws-admin-9');
        });

        yield* Effect.gen(function* driveCreate() {
          const play = yield* HtmlPlay.make(EmptyWorkspaceGate, {
            locale: 'en',
          });

          yield* play.type(HtmlLocator.label('Workspace name'), 'Acme HQ');
          yield* play.click(HtmlLocator.role('combobox'));
          yield* play.keydown(HtmlLocator.role('listbox'), 'ArrowDown');
          yield* play.keydown(HtmlLocator.role('listbox'), 'ArrowDown');
          yield* play.keydown(HtmlLocator.role('listbox'), 'Enter');
          yield* play.click(
            HtmlLocator.role('button', { name: 'Create workspace' }),
          );

          expect(submittedPayload).toContain('"name":"Acme HQ"');
          expect(submittedPayload).toContain('"role":"admin"');
          expect(play.root.emitted).toContainEqual({
            _tag: 'WorkspaceCreated',
            workspaceId: 'ws-admin-9',
            role: 'admin',
          });
        }).pipe(Effect.scoped, Effect.provide(layer));
      }),
  );

  itEffect(
    'renders recoverable error message when workspace creation fails',
    () => {
      const layer = makeEmptyGateEnv(() =>
        Effect.fail(new ConvexRpcError({ message: 'PERMISSION_DENIED' })),
      );

      return Effect.gen(function* runFailureTest() {
        const play = yield* HtmlPlay.make(EmptyWorkspaceGate, { locale: 'en' });

        yield* play.type(HtmlLocator.label('Workspace name'), 'Acme Sales');
        yield* play.click(
          HtmlLocator.role('button', { name: 'Create workspace' }),
        );

        yield* play
          .expect(HtmlLocator.role('alert'))
          .toHaveText(
            'Unable to create workspace. Contact your administrator or try again.',
          );
      }).pipe(Effect.scoped, Effect.provide(layer));
    },
  );
});
