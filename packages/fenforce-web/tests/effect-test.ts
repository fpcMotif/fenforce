import { it } from 'bun:test';
import { Cause, Effect, Exit, Layer } from 'effect';
import type { Scope } from 'effect/Scope';
import { TestClock, TestConsole } from 'effect/testing';

export { describe, expect } from 'bun:test';

const TestEnv = Layer.mergeAll(TestConsole.layer, TestClock.layer());

type TestEnvServices = Layer.Success<typeof TestEnv>;

const runEffect = async <TValue, TError>(
  effect: Effect.Effect<TValue, TError>,
): Promise<TValue> =>
  await Effect.runPromise(
    Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* executeTestEffect() {
        const exit = yield* Effect.exit(restore(effect));

        if (Exit.isFailure(exit)) {
          for (const error of Cause.prettyErrors(exit.cause)) {
            yield* Effect.logError(error);
          }
        }

        return yield* exit;
      }),
    ),
  );

export const itEffect = <TValue, TError>(
  name: string,
  body: () => Effect.Effect<TValue, TError, Scope | TestEnvServices>,
  timeout?: number,
): void => {
  it(
    name,
    async () =>
      await runEffect(body().pipe(Effect.scoped, Effect.provide(TestEnv))),
    timeout,
  );
};
