import * as matchers from '@testing-library/jest-dom/matchers';
import { beforeAll, expect, vi } from 'vite-plus/test';
import {
  ReadableStream as NodeReadableStream,
  TransformStream as NodeTransformStream,
  WritableStream as NodeWritableStream,
} from 'node:stream/web';
import { TextDecoder, TextEncoder } from 'node:util';

import { i18n } from '@lingui/core';
import { SOURCE_LOCALE } from 'twenty-shared/translations';
import { registerDefaultDataPort } from '@/ports/data/contexts/DataPortContext';
import { registerDefaultNavigationPort } from '@/ports/navigation/contexts/NavigationPortContext';
import { messages as enMessages } from '~/locales/generated/en';

expect.extend(matchers);
vi.mock('hex-rgb');
i18n.load({ [SOURCE_LOCALE]: enMessages });
i18n.activate(SOURCE_LOCALE);

beforeAll(async () => {
  const [{ apolloDataPort }, { reactRouterNavigationPort }] = await Promise.all(
    [
      import('@/ports/data/adapters/apollo/apolloDataPort'),
      import('@/ports/navigation/adapters/react-router/reactRouterNavigationPort'),
    ],
  );

  registerDefaultDataPort(apolloDataPort);
  registerDefaultNavigationPort(reactRouterNavigationPort);
});

// jsdom has no TextEncoder/TextDecoder, and @ai-sdk/provider-utils builds one
// while being imported.
if (globalThis.TextDecoder === undefined) {
  Object.assign(globalThis, { TextDecoder, TextEncoder });
}

const globalWithWebStreams = globalThis as Record<string, unknown>;

if (globalWithWebStreams.TransformStream === undefined) {
  globalWithWebStreams.TransformStream = NodeTransformStream;
}

if (globalWithWebStreams.ReadableStream === undefined) {
  globalWithWebStreams.ReadableStream = NodeReadableStream;
}

if (globalWithWebStreams.WritableStream === undefined) {
  globalWithWebStreams.WritableStream = NodeWritableStream;
}

if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'scrollTo', {
    value: () => {},
    writable: true,
  });
}

// jsdom does not implement ResizeObserver; @dnd-kit/dom expects it at import
// time.
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (globalThis.ResizeObserver === undefined) {
  globalThis.ResizeObserver =
    ResizeObserverMock as unknown as typeof ResizeObserver;
}

// jsdom does not implement AnimationEvent, so React DOM subscribes to the
// prefixed webkitAnimationEnd and never sees a dispatched animationend.
class AnimationEventMock extends Event {
  readonly animationName: string;
  readonly elapsedTime: number;
  readonly pseudoElement: string;

  constructor(type: string, init: AnimationEventInit = {}) {
    super(type, init);
    this.animationName = init.animationName ?? '';
    this.elapsedTime = init.elapsedTime ?? 0;
    this.pseudoElement = init.pseudoElement ?? '';
  }
}

if (typeof window !== 'undefined' && !('AnimationEvent' in window)) {
  Object.assign(window, { AnimationEvent: AnimationEventMock });
}

global.structuredClone = (value) => JSON.parse(JSON.stringify(value));
