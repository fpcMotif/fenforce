import { Clock, Context, Effect, Layer } from 'effect';
import {
  EMPLOYEE_SIGN_IN_ATTEMPT_KEY,
  isRecentSignInAttempt,
} from '../domain/auth.ts';

export type AttemptStorageOperations = {
  readonly recordAttempt: Effect.Effect<void>;
  readonly consumeRecentAttempt: Effect.Effect<boolean>;
  readonly clearAttempt: Effect.Effect<void>;
};

const safeSessionStorage = (): Storage | null => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

export class AttemptStorage extends Context.Service<
  AttemptStorage,
  AttemptStorageOperations
>()('fenforce-web/AttemptStorage') {
  static readonly layerBrowser: Layer.Layer<AttemptStorage> = Layer.succeed(
    AttemptStorage,
    {
      recordAttempt: Effect.gen(function* recordAttempt() {
        const now = yield* Clock.currentTimeMillis;

        safeSessionStorage()?.setItem(
          EMPLOYEE_SIGN_IN_ATTEMPT_KEY,
          String(now),
        );
      }),
      consumeRecentAttempt: Effect.gen(function* consumeRecentAttempt() {
        const storage = safeSessionStorage();

        if (storage === null) {
          return false;
        }

        const raw = storage.getItem(EMPLOYEE_SIGN_IN_ATTEMPT_KEY);
        const now = yield* Clock.currentTimeMillis;

        storage.removeItem(EMPLOYEE_SIGN_IN_ATTEMPT_KEY);

        return isRecentSignInAttempt(raw, now);
      }),
      clearAttempt: Effect.sync(() => {
        safeSessionStorage()?.removeItem(EMPLOYEE_SIGN_IN_ATTEMPT_KEY);
      }),
    },
  );

  static readonly layerMemory = (
    initialTimestamp: string | null = null,
    nowProvider: () => number = Date.now,
  ): Layer.Layer<AttemptStorage> =>
    Layer.sync(AttemptStorage, () => {
      let stored = initialTimestamp;

      return {
        recordAttempt: Effect.sync(() => {
          stored = String(nowProvider());
        }),
        consumeRecentAttempt: Effect.sync(() => {
          const current = stored;

          stored = null;

          return isRecentSignInAttempt(current, nowProvider());
        }),
        clearAttempt: Effect.sync(() => {
          stored = null;
        }),
      };
    });
}
