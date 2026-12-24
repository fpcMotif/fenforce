import { isString } from '@sniptt/guards';
import { ConvexClient } from 'convex/browser';
import type { ConnectionState } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';
import type { Value } from 'convex/values';
import { ConvexError } from 'convex/values';
import {
  Cause,
  Context,
  Data,
  Effect,
  Layer,
  Option,
  PubSub,
  Queue,
  Stream,
} from 'effect';
import { extractErrorMessage } from '../domain/auth.ts';

export type ConvexArgs = Readonly<Record<string, Value | undefined>>;

export class ConvexRpcError extends Data.TaggedError('ConvexRpcError')<{
  readonly message: string;
  readonly code?: string | undefined;
}> {}

export type ConvexOperations = {
  readonly query: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<Value, ConvexRpcError>;
  readonly watchQuery: (
    name: string,
    args: ConvexArgs,
  ) => Stream.Stream<Value, ConvexRpcError>;
  readonly mutation: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<Value, ConvexRpcError>;
  readonly action: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<Value, ConvexRpcError>;
  readonly isConnected: Effect.Effect<boolean>;
  readonly connectionChanges: Stream.Stream<boolean>;
  readonly setAuthToken: (token: Option.Option<string>) => Effect.Effect<void>;
  readonly clearCache: Effect.Effect<void>;
};

export type ConvexMemoryHandlers = {
  readonly query?: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<Value, Error | ConvexRpcError>;
  readonly mutation?: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<Value, Error | ConvexRpcError>;
  readonly action?: (
    name: string,
    args: ConvexArgs,
  ) => Effect.Effect<Value, Error | ConvexRpcError>;
  readonly initiallyConnected?: boolean;
};

export type ConvexMemoryController = {
  readonly layer: Layer.Layer<ConvexClientService>;
  readonly setConnected: (connected: boolean) => Effect.Effect<void>;
  readonly notifyQueries: () => Effect.Effect<void>;
  readonly clearCacheCount: () => number;
  readonly lastAuthToken: () => Option.Option<string>;
};

const extractConvexErrorCode = (
  failure: Error | string | Value,
): string | undefined =>
  failure instanceof ConvexError && isString(failure.data)
    ? failure.data
    : undefined;

export const toRpcError = (failure: Error | string | Value): ConvexRpcError =>
  new ConvexRpcError({
    message: extractErrorMessage(failure),
    code: extractConvexErrorCode(failure),
  });

const callRpc = (
  promiseFactory: () => Promise<Value>,
): Effect.Effect<Value, ConvexRpcError> =>
  Effect.tryPromise({
    try: promiseFactory,
    catch: (caught) =>
      toRpcError(caught instanceof Error ? caught : String(caught)),
  });

const defaultHandler = (
  kind: string,
  name: string,
): Effect.Effect<Value, ConvexRpcError> =>
  Effect.fail(
    new ConvexRpcError({
      message: `Unconfigured memory Convex ${kind}: ${name}`,
    }),
  );

const mapMemoryError = (
  eff: Effect.Effect<Value, Error | ConvexRpcError>,
): Effect.Effect<Value, ConvexRpcError> =>
  eff.pipe(
    Effect.mapError((failure) =>
      failure instanceof ConvexRpcError ? failure : toRpcError(failure),
    ),
  );

const createBrowserClientResource = (url: string) =>
  Effect.acquireRelease(
    Effect.sync(() => new ConvexClient(url, { unsavedChangesWarning: false })),
    (client) =>
      Effect.promise(async () => {
        await client.close();
      }),
  );

const makeMemoryOperations = (
  handlers: ConvexMemoryHandlers,
  connectionPubSub: PubSub.PubSub<boolean>,
  queryPubSub: PubSub.PubSub<null>,
  state: {
    connected: boolean;
    clearCount: number;
    authToken: Option.Option<string>;
  },
): ConvexOperations => {
  const runQuery = (
    name: string,
    args: ConvexArgs,
  ): Effect.Effect<Value, ConvexRpcError> =>
    handlers.query
      ? mapMemoryError(handlers.query(name, args))
      : defaultHandler('query', name);

  return {
    query: runQuery,
    watchQuery: (name, args) =>
      Stream.concat(
        Stream.fromEffect(runQuery(name, args)),
        Stream.fromPubSub(queryPubSub).pipe(
          Stream.mapEffect(() => runQuery(name, args)),
        ),
      ),
    mutation: (name, args) =>
      (handlers.mutation
        ? mapMemoryError(handlers.mutation(name, args))
        : defaultHandler('mutation', name)
      ).pipe(
        Effect.tap(() => PubSub.publish(queryPubSub, null).pipe(Effect.asVoid)),
      ),
    action: (name, args) =>
      handlers.action
        ? mapMemoryError(handlers.action(name, args))
        : defaultHandler('action', name),
    isConnected: Effect.sync(() => state.connected),
    connectionChanges: Stream.fromPubSub(connectionPubSub),
    setAuthToken: (token) =>
      Effect.sync(() => {
        state.authToken = token;
      }),
    clearCache: Effect.sync(() => {
      state.clearCount += 1;
    }),
  };
};

export class ConvexClientService extends Context.Service<
  ConvexClientService,
  ConvexOperations
>()('fenforce-web/ConvexClientService') {
  static readonly layerBrowser = (
    url: string,
  ): Layer.Layer<ConvexClientService> =>
    Layer.effect(
      ConvexClientService,
      Effect.gen(function* buildBrowserConvex() {
        const client = yield* createBrowserClientResource(url);
        const pubsub = yield* PubSub.unbounded<boolean>();
        const services = yield* Effect.context();
        const runSync = Effect.runSyncWith(services);

        let tokenState: Option.Option<string> = Option.none();
        let lastConnected = client.connectionState().isWebSocketConnected;

        client.setAuth(async () => Option.getOrNull(tokenState));

        const unsubscribe = client.subscribeToConnectionState(
          (next: ConnectionState) => {
            if (next.isWebSocketConnected !== lastConnected) {
              lastConnected = next.isWebSocketConnected;
              runSync(PubSub.publish(pubsub, lastConnected));
            }
          },
        );

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            unsubscribe();
          }),
        );

        return {
          query: (name, args) =>
            callRpc(
              async () =>
                await client.query(
                  makeFunctionReference<'query', ConvexArgs, Value>(name),
                  args,
                ),
            ),
          watchQuery: (name, args) =>
            Stream.callback<Value, ConvexRpcError>(
              Effect.fnUntraced(function* registerConvexWatch(queue) {
                const stopWatching = client.onUpdate(
                  makeFunctionReference<'query', ConvexArgs, Value>(name),
                  args,
                  (value) => {
                    Queue.offerUnsafe(queue, value);
                  },
                  (failure) => {
                    Queue.failCauseUnsafe(
                      queue,
                      Cause.fail(toRpcError(failure)),
                    );
                  },
                );

                yield* Effect.addFinalizer(() =>
                  Effect.sync(() => {
                    stopWatching();
                  }),
                );
              }),
            ),
          mutation: (name, args) =>
            callRpc(
              async () =>
                await client.mutation(
                  makeFunctionReference<'mutation', ConvexArgs, Value>(name),
                  args,
                ),
            ),
          action: (name, args) =>
            callRpc(
              async () =>
                await client.action(
                  makeFunctionReference<'action', ConvexArgs, Value>(name),
                  args,
                ),
            ),
          isConnected: Effect.sync(
            () => client.connectionState().isWebSocketConnected,
          ),
          connectionChanges: Stream.fromPubSub(pubsub),
          setAuthToken: (token) =>
            Effect.sync(() => {
              tokenState = token;
            }),
          clearCache: Effect.void,
        };
      }),
    );

  static readonly makeMemory = (
    handlers: ConvexMemoryHandlers,
  ): ConvexMemoryController => {
    const state = {
      connected: handlers.initiallyConnected ?? true,
      clearCount: 0,
      authToken: Option.none<string>(),
    };

    const connectionPubSub = Effect.runSync(PubSub.unbounded<boolean>());
    const queryPubSub = Effect.runSync(PubSub.unbounded<null>());

    const layer = Layer.succeed(
      ConvexClientService,
      makeMemoryOperations(handlers, connectionPubSub, queryPubSub, state),
    );

    return {
      layer,
      setConnected: (connected) =>
        Effect.gen(function* updateConnected() {
          if (state.connected === connected) {
            return;
          }

          state.connected = connected;
          yield* PubSub.publish(connectionPubSub, connected);
        }),
      notifyQueries: () =>
        PubSub.publish(queryPubSub, null).pipe(Effect.asVoid),
      clearCacheCount: () => state.clearCount,
      lastAuthToken: () => state.authToken,
    };
  };
}

export const convexConnectionStream = <Msg>(
  mapConnected: (connected: boolean) => Msg,
): Stream.Stream<Msg, never, ConvexClientService> =>
  ConvexClientService.use((client) =>
    client.isConnected.pipe(
      Effect.map((initial) =>
        Stream.fromIterable([initial]).pipe(
          Stream.concat(client.connectionChanges),
          Stream.map(mapConnected),
        ),
      ),
    ),
  ).pipe(Stream.unwrap);
