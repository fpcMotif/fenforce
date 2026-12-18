import { MockedProvider } from '@apollo/client/testing/react';
import { renderHook, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { ConnectedAccountProvider } from 'twenty-shared/types';

import { ApolloDataPortProvider } from '@/ports/data/adapters/apollo/ApolloDataPortProvider';
import { DataPortContext } from '@/ports/data/contexts/DataPortContext';
import {
  type CoreConnectedAccount,
  type DataPort,
} from '@/ports/data/types/DataPort';
import { GET_MY_CALENDAR_CHANNELS } from '@/settings/accounts/graphql/queries/getMyCalendarChannels';
import { GET_MY_CONNECTED_ACCOUNTS } from '@/settings/accounts/graphql/queries/getMyConnectedAccounts';
import { GET_MY_MESSAGE_CHANNELS } from '@/settings/accounts/graphql/queries/getMyMessageChannels';
import { useMyConnectedAccounts } from '@/settings/accounts/hooks/useMyConnectedAccounts';

const mockGoogleAccount: CoreConnectedAccount = {
  id: 'acc-google',
  handle: 'ada@example.com',
  provider: ConnectedAccountProvider.GOOGLE,
  authFailedAt: null,
  archivedAt: null,
  scopes: null,
  handleAliases: null,
  lastSignedInAt: null,
  userWorkspaceId: 'user-workspace-1',
  connectionProviderId: null,
  name: 'Ada Lovelace',
  visibility: 'user',
  lastCredentialsRefreshedAt: null,
  connectionParameters: {},
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  __typename: 'ConnectedAccount',
};

const mockOidcAccount: CoreConnectedAccount = {
  id: 'acc-oidc',
  handle: 'sso@example.com',
  provider: ConnectedAccountProvider.OIDC,
  authFailedAt: null,
  archivedAt: null,
  scopes: null,
  handleAliases: null,
  lastSignedInAt: null,
  userWorkspaceId: 'user-workspace-1',
  connectionProviderId: null,
  name: 'SSO Account',
  visibility: 'user',
  lastCredentialsRefreshedAt: null,
  connectionParameters: {},
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  __typename: 'ConnectedAccount',
};

const mockMessageChannel = {
  id: 'msg-1',
  handle: 'ada@example.com',
  connectedAccountId: 'acc-google',
  __typename: 'MessageChannel',
};

const mockCalendarChannel = {
  id: 'cal-1',
  handle: 'ada@example.com',
  connectedAccountId: 'acc-google',
  __typename: 'CalendarChannel',
};

describe('useMyConnectedAccounts', () => {
  it('loads and filters email/calendar accounts through ApolloDataPortProvider', async () => {
    const mocks = [
      {
        request: { query: GET_MY_CONNECTED_ACCOUNTS },
        result: {
          data: {
            myConnectedAccounts: [mockGoogleAccount, mockOidcAccount],
          },
        },
      },
      {
        request: { query: GET_MY_MESSAGE_CHANNELS },
        result: {
          data: {
            myMessageChannels: [mockMessageChannel],
          },
        },
      },
      {
        request: { query: GET_MY_CALENDAR_CHANNELS },
        result: {
          data: {
            myCalendarChannels: [mockCalendarChannel],
          },
        },
      },
    ];

    const wrapper = ({ children }: { children: ReactNode }) => (
      <MockedProvider mocks={mocks}>
        <ApolloDataPortProvider>{children}</ApolloDataPortProvider>
      </MockedProvider>
    );

    const { result } = renderHook(() => useMyConnectedAccounts(), { wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.accounts).toHaveLength(1);
    expect(result.current.accounts[0]?.id).toBe('acc-google');
    expect(result.current.accounts[0]?.messageChannels).toHaveLength(1);
    expect(result.current.accounts[0]?.calendarChannels).toHaveLength(1);
  });

  it('delegates to a custom/Convex DataPort without Apollo', () => {
    const customPort: DataPort = {
      useFindManyRecords: () => {
        throw new Error('not used');
      },
      useCreateOneRecord: () => {
        throw new Error('not used');
      },
      useMyConnectedAccounts: () => ({
        accounts: [mockGoogleAccount, mockOidcAccount],
        loading: false,
      }),
      useMyMessageChannels: () => ({
        channels: [mockMessageChannel as never],
        loading: false,
      }),
      useMyCalendarChannels: () => ({
        channels: [mockCalendarChannel as never],
        loading: false,
      }),
      useBillingPortalSession: () => ({
        getBillingPortalSession: async () => ({ url: undefined }),
        loading: false,
      }),
      useAuthOperations: () => {
        throw new Error('not used');
      },
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataPortContext.Provider value={customPort}>
        {children}
      </DataPortContext.Provider>
    );

    const { result } = renderHook(() => useMyConnectedAccounts(), { wrapper });

    expect(result.current.loading).toBe(false);
    expect(result.current.accounts).toHaveLength(1);
    expect(result.current.accounts[0]?.handle).toBe('ada@example.com');
    expect(result.current.accounts[0]?.messageChannels).toHaveLength(1);
    expect(result.current.accounts[0]?.calendarChannels).toHaveLength(1);
  });
});
