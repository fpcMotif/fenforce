import type { AllMessages, I18n } from '@lingui/core';
import { setupI18n } from '@lingui/core';
import { Context, Effect, Layer, PubSub, Stream } from 'effect';
import type { SupportedLocale } from '../domain/locale.ts';
import { messages as arSaMessages } from './catalogs/ar-SA.ts';
import { messages as enMessages } from './catalogs/en.ts';
import { messages as heIlMessages } from './catalogs/he-IL.ts';
import { messages as pseudoEnMessages } from './catalogs/pseudo-en.ts';
import { messages as zhCnMessages } from './catalogs/zh-CN.ts';
import { messages as zhTwMessages } from './catalogs/zh-TW.ts';
import type { MessageKey } from './messages.ts';

const ALL_MESSAGES: AllMessages = {
  en: enMessages,
  'zh-CN': zhCnMessages,
  'zh-TW': zhTwMessages,
  'pseudo-en': pseudoEnMessages,
  'ar-SA': arSaMessages,
  'he-IL': heIlMessages,
};

export type Translator = (key: MessageKey) => string;

export const makeTranslator = (locale: SupportedLocale): Translator => {
  const i18n = setupI18n({ locale, messages: ALL_MESSAGES });

  return (key: MessageKey): string => i18n._(key);
};

type LinguiOperations = {
  readonly currentLocale: Effect.Effect<SupportedLocale>;
  readonly activate: (locale: SupportedLocale) => Effect.Effect<void>;
  readonly translate: (key: MessageKey) => Effect.Effect<string>;
  readonly localeChanges: Stream.Stream<SupportedLocale>;
};

export class LinguiService extends Context.Service<
  LinguiService,
  LinguiOperations
>()('fenforce-web/LinguiService') {
  static readonly makeLayer = (
    initialLocale: SupportedLocale = 'en',
  ): Layer.Layer<LinguiService> =>
    Layer.effect(
      LinguiService,
      Effect.gen(function* buildLinguiService() {
        let active: SupportedLocale = initialLocale;

        const i18n: I18n = setupI18n({
          locale: initialLocale,
          messages: ALL_MESSAGES,
        });

        const pubsub = yield* PubSub.unbounded<SupportedLocale>();

        return {
          currentLocale: Effect.sync(() => active),
          activate: (locale) =>
            Effect.gen(function* activateLocale() {
              active = locale;
              i18n.activate(locale);
              yield* PubSub.publish(pubsub, locale);
            }),
          translate: (key) => Effect.sync(() => i18n._(key)),
          localeChanges: Stream.fromPubSub(pubsub),
        };
      }),
    );

  static readonly layer: Layer.Layer<LinguiService> =
    LinguiService.makeLayer('en');
}
