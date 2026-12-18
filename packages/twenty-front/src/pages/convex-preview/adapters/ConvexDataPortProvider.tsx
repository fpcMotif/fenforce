import { useAuthActions } from '@convex-dev/auth/react';
import { useConvexPaginatedQuery } from '@convex-dev/react-query';
import { useMutation } from 'convex/react';
import { type PropsWithChildren, useMemo, useState } from 'react';

import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { DataPortContext } from '@/ports/data/contexts/DataPortContext';
import {
  type AuthPortOperations,
  type DataPort,
  type UseCreateOneRecordPortParams,
  type UseCreateOneRecordPortResult,
  type UseFindManyRecordsPortParams,
  type UseFindManyRecordsPortResult,
} from '@/ports/data/types/DataPort';

// oxlint-disable-next-line no-restricted-imports
import { api } from '../../../../../../deployments/convex/convex/_generated/api';
// oxlint-disable-next-line no-restricted-imports
import type { Id } from '../../../../../../deployments/convex/convex/_generated/dataModel';

export type ConvexCompanyRecord = ObjectRecord & {
  _id: Id<'workspaceCompanies'>;
  name: string;
  domainName: {
    primaryLinkUrl: string;
    primaryLinkLabel: string;
  };
  accountOwnerId: Id<'workspaceMembers'> | null;
  accountOwnerName: string | null;
  createdByName: string;
  createdAt: number;
};

export type ConvexCompanyCreateInput = Partial<ConvexCompanyRecord> & {
  name?: string;
  domainName?:
    | string
    | {
        primaryLinkUrl: string;
        primaryLinkLabel: string;
      };
  accountOwnerId?: Id<'workspaceMembers'> | null;
};

export const createConvexDataPort = (
  workspaceId: Id<'workspaces'>,
): DataPort => {
  const useConvexFindManyRecords = <T extends ObjectRecord = ObjectRecord>({
    objectNameSingular,
    skip,
    limit = 25,
  }: UseFindManyRecordsPortParams<T>): UseFindManyRecordsPortResult<T> => {
    const isCompany = objectNameSingular === 'company';
    const companies = useConvexPaginatedQuery(
      api.workspaceCompanies.list,
      skip || !isCompany ? 'skip' : { workspaceId },
      { initialNumItems: limit },
    );

    const records = useMemo(
      () =>
        companies.results.map((company) => ({
          ...company,
          id: company._id,
          __typename: 'Company',
        })) as unknown as T[],
      [companies.results],
    );

    const hasNextPage =
      companies.status === 'CanLoadMore' || companies.status === 'LoadingMore';

    return {
      records,
      totalCount: records.length,
      loading: companies.status === 'LoadingFirstPage',
      error: undefined,
      fetchMoreRecords: async () => {
        if (companies.status === 'CanLoadMore') {
          companies.loadMore(limit);
        }
      },
      queryIdentifier: `convex:${workspaceId}:${objectNameSingular}`,
      hasNextPage,
      pageInfo: {
        hasNextPage,
      },
      refetch: async () => undefined,
    };
  };

  const useConvexCreateOneRecord = <
    CreatedObjectRecord extends ObjectRecord = ObjectRecord,
  >({
    objectNameSingular,
  }: UseCreateOneRecordPortParams): UseCreateOneRecordPortResult<CreatedObjectRecord> => {
    const createCompany = useMutation(api.workspaceCompanies.create);
    const [loading, setLoading] = useState(false);

    const createOneRecord = async (
      recordInput: Partial<CreatedObjectRecord>,
    ): Promise<CreatedObjectRecord> => {
      if (objectNameSingular !== 'company') {
        throw new Error(
          `ConvexDataPort does not support creating "${objectNameSingular}" records yet.`,
        );
      }

      setLoading(true);

      try {
        const companyInput = recordInput as ConvexCompanyCreateInput;
        const domainName =
          typeof companyInput.domainName === 'string'
            ? companyInput.domainName
            : (companyInput.domainName?.primaryLinkLabel ?? '');

        const companyId = await createCompany({
          workspaceId,
          name: companyInput.name ?? '',
          domainName,
          accountOwnerId: companyInput.accountOwnerId ?? null,
        });

        return {
          ...recordInput,
          id: companyId,
          _id: companyId,
          __typename: 'Company',
        } as unknown as CreatedObjectRecord;
      } finally {
        setLoading(false);
      }
    };

    return {
      createOneRecord,
      loading,
    };
  };

  const useConvexAuthOperations = (): AuthPortOperations => {
    const { signOut } = useAuthActions();

    const unsupported = (operation: string) => () =>
      Promise.reject(
        new Error(
          `ConvexDataPort auth operation "${operation}" is not supported in preview.`,
        ),
      );

    return {
      checkUserExistsData: undefined,
      checkUserExistsQuery: unsupported('checkUserExistsQuery'),
      getLoginTokenFromCredentials: unsupported('getLoginTokenFromCredentials'),
      signIn: unsupported('signIn'),
      signUp: unsupported('signUp'),
      signUpInWorkspace: unsupported('signUpInWorkspace'),
      getAuthTokensFromLoginToken: unsupported('getAuthTokensFromLoginToken'),
      verifyEmailAndGetLoginToken: unsupported('verifyEmailAndGetLoginToken'),
      verifyEmailAndGetWorkspaceAgnosticToken: unsupported(
        'verifyEmailAndGetWorkspaceAgnosticToken',
      ),
      getAuthTokensFromOtp: unsupported('getAuthTokensFromOtp'),
      signOut: async () => {
        await signOut();

        return { data: null };
      },
      loadWorkspaceCreationDefaults: unsupported(
        'loadWorkspaceCreationDefaults',
      ),
    };
  };

  return {
    useFindManyRecords: useConvexFindManyRecords,
    useCreateOneRecord: useConvexCreateOneRecord,
    useMyConnectedAccounts: () => ({ accounts: [], loading: false }),
    useMyMessageChannels: () => ({ channels: [], loading: false }),
    useMyCalendarChannels: () => ({ channels: [], loading: false }),
    useBillingPortalSession: () => ({
      getBillingPortalSession: async () => ({ url: undefined }),
      loading: false,
    }),
    useAuthOperations: useConvexAuthOperations,
  };
};

type ConvexDataPortProviderProps = PropsWithChildren<{
  workspaceId: Id<'workspaces'>;
}>;

export const ConvexDataPortProvider = ({
  workspaceId,
  children,
}: ConvexDataPortProviderProps) => {
  const port = useMemo(() => createConvexDataPort(workspaceId), [workspaceId]);

  return (
    <DataPortContext.Provider value={port}>{children}</DataPortContext.Provider>
  );
};
