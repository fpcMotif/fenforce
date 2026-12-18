import { useApolloAuthOperations } from '@/ports/data/adapters/apollo/hooks/useApolloAuthOperations';
import { useApolloCreateOneRecord } from '@/ports/data/adapters/apollo/hooks/useApolloCreateOneRecord';
import { useApolloFindManyRecords } from '@/ports/data/adapters/apollo/hooks/useApolloFindManyRecords';
import {
  useApolloBillingPortalSession,
  useApolloMyCalendarChannels,
  useApolloMyConnectedAccounts,
  useApolloMyMessageChannels,
} from '@/ports/data/adapters/apollo/hooks/useApolloSettingsOperations';
import { type DataPort } from '@/ports/data/types/DataPort';

export const apolloDataPort: DataPort = {
  useFindManyRecords: useApolloFindManyRecords,
  useCreateOneRecord: useApolloCreateOneRecord,
  useMyConnectedAccounts: useApolloMyConnectedAccounts,
  useMyMessageChannels: useApolloMyMessageChannels,
  useMyCalendarChannels: useApolloMyCalendarChannels,
  useBillingPortalSession: useApolloBillingPortalSession,
  useAuthOperations: useApolloAuthOperations,
};
