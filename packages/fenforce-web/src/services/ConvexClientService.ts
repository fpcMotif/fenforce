import { ConvexClient } from 'convex/browser';
import type { FunctionReference } from 'convex/server';
import { Context, Effect, Layer } from 'effect';

import type {
  CompanyRecord,
  ConnectionSnapshot,
  RawCompanyDto,
  RawSessionDto,
  RawWorkspaceDto,
  SessionInfo,
  WorkspaceRole,
  WorkspaceSummary,
} from './types.ts';

type ConvexQueryReference = FunctionReference<'query'>;
type ConvexMutationReference = FunctionReference<'mutation'>;

type ConvexClientError = {
  readonly _tag: 'ConvexClientError';
  readonly message: string;
  readonly cause: unknown;
};

type ConvexClientShape = {
  readonly query: <TResult>(
    reference: ConvexQueryReference,
    args: Record<string, unknown>,
  ) => Effect.Effect<TResult, ConvexClientError>;
  readonly mutation: <TResult>(
    reference: ConvexMutationReference,
    args: Record<string, unknown>,
  ) => Effect.Effect<TResult, ConvexClientError>;
  readonly subscribe: <TResult>(
    reference: ConvexQueryReference,
    args: Record<string, unknown>,
    onUpdate: (value: TResult) => void,
    onError?: (error: Error) => void,
  ) => () => void;
  readonly connectionState: () => ConnectionSnapshot;
  readonly subscribeToConnectionState: (
    listener: (snapshot: ConnectionSnapshot) => void,
  ) => () => void;
  readonly close: () => Effect.Effect<void>;
};

export class ConvexClientService extends Context.Service<
  ConvexClientService,
  ConvexClientShape
>()('fenforce/ConvexClientService') {}

const toConvexError = (cause: unknown): ConvexClientError => ({
  _tag: 'ConvexClientError',
  message: cause instanceof Error ? cause.message : String(cause),
  cause,
});

const normalizeText = (
  value: string | null | undefined,
  fallback = '',
): string => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
};

const normalizeDomain = (raw: RawCompanyDto['domainName']) => ({
  primaryLinkUrl: normalizeText(raw?.primaryLinkUrl),
  primaryLinkLabel: normalizeText(raw?.primaryLinkLabel),
});

// Normalize raw DTOs at the service boundary so exactOptionalPropertyTypes never leaks to UI.
export const normalizeCompanyRecord = (raw: RawCompanyDto): CompanyRecord => {
  const ownerName = normalizeText(raw.accountOwnerName);
  return {
    id: raw._id,
    name: raw.name.trim(),
    domainName: normalizeDomain(raw.domainName),
    accountOwnerId: raw.accountOwnerId ?? null,
    accountOwnerName: ownerName || null,
    createdByName: normalizeText(raw.createdByName, 'System'),
    createdAt: raw.createdAt ?? 0,
    revision: raw.revision ?? 1,
  };
};

const normalizeRole = (role: WorkspaceRole | null | undefined): WorkspaceRole =>
  role ?? 'seller';

export const normalizeWorkspaceSummary = (
  raw: RawWorkspaceDto,
): WorkspaceSummary => ({
  workspaceId: raw.workspaceId,
  name: raw.name?.trim() || 'Untitled workspace',
  role: normalizeRole(raw.role),
});

export const normalizeSessionInfo = (
  raw: RawSessionDto | null | undefined,
): SessionInfo | null => {
  if (raw === null || raw === undefined) {
    return null;
  }

  return {
    sessionId: raw.sessionId?.trim() || 'session',
    userId: raw.userId?.trim() || 'user',
    email: raw.email?.trim() || '',
    expiresAt: raw.expiresAt,
  };
};

const makeBrowserShape = (client: ConvexClient): ConvexClientShape => ({
  query: <TResult>(
    reference: ConvexQueryReference,
    args: Record<string, unknown>,
  ) =>
    Effect.tryPromise({
      try: () => client.query(reference, args) as Promise<TResult>,
      catch: toConvexError,
    }),
  mutation: <TResult>(
    reference: ConvexMutationReference,
    args: Record<string, unknown>,
  ) =>
    Effect.tryPromise({
      try: () => client.mutation(reference, args) as Promise<TResult>,
      catch: toConvexError,
    }),
  subscribe: <TResult>(
    reference: ConvexQueryReference,
    args: Record<string, unknown>,
    onUpdate: (value: TResult) => void,
    onError?: (error: Error) => void,
  ) =>
    client.onUpdate(
      reference,
      args,
      (value) => onUpdate(value as TResult),
      onError,
    ),
  connectionState: () => {
    const state = client.connectionState();
    return {
      isWebSocketConnected: state.isWebSocketConnected,
      hasEverConnected: state.hasEverConnected,
    };
  },
  subscribeToConnectionState: (listener) =>
    client.subscribeToConnectionState((state) => {
      listener({
        isWebSocketConnected: state.isWebSocketConnected,
        hasEverConnected: state.hasEverConnected,
      });
    }),
  close: () => Effect.promise(() => client.close()),
});

export const makeConvexClientLayer = (
  convexUrl: string,
): Layer.Layer<ConvexClientService> =>
  Layer.effect(
    ConvexClientService,
    Effect.acquireRelease(
      Effect.sync(() => makeBrowserShape(new ConvexClient(convexUrl))),
      (service) => service.close(),
    ),
  );

type MockConvexHandlers = {
  readonly query?: (
    reference: ConvexQueryReference,
    args: Record<string, unknown>,
  ) => Promise<unknown>;
  readonly mutation?: (
    reference: ConvexMutationReference,
    args: Record<string, unknown>,
  ) => Promise<unknown>;
  readonly connectionState?: () => ConnectionSnapshot;
};

export const makeTestConvexClientLayer = (
  handlers: MockConvexHandlers = {},
): Layer.Layer<ConvexClientService> =>
  Layer.succeed(ConvexClientService, {
    query: <TResult>(
      reference: ConvexQueryReference,
      args: Record<string, unknown>,
    ) =>
      Effect.tryPromise({
        try: () =>
          handlers.query
            ? (handlers.query(reference, args) as Promise<TResult>)
            : Promise.resolve(null as TResult),
        catch: toConvexError,
      }),
    mutation: <TResult>(
      reference: ConvexMutationReference,
      args: Record<string, unknown>,
    ) =>
      Effect.tryPromise({
        try: () =>
          handlers.mutation
            ? (handlers.mutation(reference, args) as Promise<TResult>)
            : Promise.resolve(null as TResult),
        catch: toConvexError,
      }),
    subscribe: () => () => undefined,
    connectionState: () =>
      handlers.connectionState
        ? handlers.connectionState()
        : { isWebSocketConnected: true, hasEverConnected: true },
    subscribeToConnectionState: () => () => undefined,
    close: () => Effect.void,
  });
