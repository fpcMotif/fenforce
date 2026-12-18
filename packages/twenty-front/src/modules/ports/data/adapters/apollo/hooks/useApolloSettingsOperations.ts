import { useApolloClient, useLazyQuery, useQuery } from '@apollo/client/react';
import { useCallback } from 'react';

import { type CalendarChannel } from '@/accounts/types/CalendarChannel';
import { type MessageChannel } from '@/accounts/types/MessageChannel';
import {
  type CoreConnectedAccount,
  type UseBillingPortalSessionPortResult,
  type UseMyCalendarChannelsPortResult,
  type UseMyConnectedAccountsPortResult,
  type UseMyMessageChannelsPortResult,
} from '@/ports/data/types/DataPort';
import { GET_MY_CALENDAR_CHANNELS } from '@/settings/accounts/graphql/queries/getMyCalendarChannels';
import { GET_MY_CONNECTED_ACCOUNTS } from '@/settings/accounts/graphql/queries/getMyConnectedAccounts';
import { GET_MY_MESSAGE_CHANNELS } from '@/settings/accounts/graphql/queries/getMyMessageChannels';
import { BillingPortalSessionDocument } from '~/generated-metadata/graphql';

export const useApolloMyConnectedAccounts =
  (): UseMyConnectedAccountsPortResult => {
    const apolloClient = useApolloClient();

    const { data, loading } = useQuery<{
      myConnectedAccounts: CoreConnectedAccount[];
    }>(GET_MY_CONNECTED_ACCOUNTS, {
      client: apolloClient,
    });

    return {
      accounts: data?.myConnectedAccounts ?? [],
      loading,
    };
  };

export const useApolloMyMessageChannels =
  (): UseMyMessageChannelsPortResult => {
    const apolloClient = useApolloClient();

    const { data, loading } = useQuery<{
      myMessageChannels: MessageChannel[];
    }>(GET_MY_MESSAGE_CHANNELS, {
      client: apolloClient,
    });

    return {
      channels: data?.myMessageChannels ?? [],
      loading,
    };
  };

export const useApolloMyCalendarChannels =
  (): UseMyCalendarChannelsPortResult => {
    const apolloClient = useApolloClient();

    const { data, loading } = useQuery<{
      myCalendarChannels: CalendarChannel[];
    }>(GET_MY_CALENDAR_CHANNELS, {
      client: apolloClient,
    });

    return {
      channels: data?.myCalendarChannels ?? [],
      loading,
    };
  };

export const useApolloBillingPortalSession =
  (): UseBillingPortalSessionPortResult => {
    const [fetchBillingPortalSession, { loading }] = useLazyQuery(
      BillingPortalSessionDocument,
      {
        fetchPolicy: 'network-only',
      },
    );

    const getBillingPortalSession = useCallback(
      async (variables: { returnUrlPath: string }) => {
        const { data } = await fetchBillingPortalSession({
          variables,
        });

        return {
          url: data?.billingPortalSession.url ?? undefined,
        };
      },
      [fetchBillingPortalSession],
    );

    return {
      getBillingPortalSession,
      loading,
    };
  };
