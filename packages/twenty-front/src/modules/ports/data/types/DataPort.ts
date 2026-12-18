import { type CalendarChannel } from '@/accounts/types/CalendarChannel';
import { type ConnectedAccount } from '@/accounts/types/ConnectedAccount';
import { type MessageChannel } from '@/accounts/types/MessageChannel';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type ObjectMetadataItemIdentifier } from '@/object-metadata/types/ObjectMetadataItemIdentifier';
import { type RecordGqlConnectionEdgesRequired } from '@/object-record/graphql/types/RecordGqlConnectionEdgesRequired';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { type OnFindManyRecordsCompleted } from '@/object-record/types/OnFindManyRecordsCompleted';
import {
  type RecordGqlOperationGqlRecordFields,
  type RecordGqlOperationVariables,
} from 'twenty-shared/types';
import {
  type CheckUserExistsQuery,
  type CheckUserExistsQueryVariables,
  type GetAuthTokensFromLoginTokenMutation,
  type GetAuthTokensFromLoginTokenMutationVariables,
  type GetAuthTokensFromOtpMutation,
  type GetAuthTokensFromOtpMutationVariables,
  type GetLoginTokenFromCredentialsMutation,
  type GetLoginTokenFromCredentialsMutationVariables,
  type SignInMutation,
  type SignInMutationVariables,
  type SignOutMutation,
  type SignUpInWorkspaceMutation,
  type SignUpInWorkspaceMutationVariables,
  type SignUpMutation,
  type SignUpMutationVariables,
  type VerifyEmailAndGetLoginTokenMutation,
  type VerifyEmailAndGetLoginTokenMutationVariables,
  type VerifyEmailAndGetWorkspaceAgnosticTokenMutation,
  type VerifyEmailAndGetWorkspaceAgnosticTokenMutationVariables,
} from '~/generated-metadata/graphql';

export type DataFetchPolicy =
  | 'cache-first'
  | 'cache-only'
  | 'cache-and-network'
  | 'network-only'
  | 'no-cache'
  | 'standby';

export type DataPageInfo = {
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
  startCursor?: string | null;
  endCursor?: string | null;
};

export type UseFindManyRecordsPortParams<T> = ObjectMetadataItemIdentifier &
  RecordGqlOperationVariables & {
    onError?: (error?: Error) => void;
    onCompleted?: OnFindManyRecordsCompleted<T>;
    skip?: boolean;
    recordGqlFields?: RecordGqlOperationGqlRecordFields;
    fetchPolicy?: DataFetchPolicy;
    withSoftDeleted?: boolean;
  };

export type UseFindManyRecordsPortResult<T extends ObjectRecord> = {
  objectMetadataItem?: EnrichedObjectMetadataItem;
  records: T[];
  totalCount?: number;
  loading: boolean;
  error?: Error;
  fetchMoreRecords: () => Promise<
    { data?: RecordGqlConnectionEdgesRequired; error?: Error } | undefined
  >;
  queryIdentifier: string;
  hasNextPage: boolean;
  pageInfo?: DataPageInfo;
  refetch: (...args: any[]) => Promise<unknown>;
};

export type UseCreateOneRecordPortParams = {
  objectNameSingular: string;
  recordGqlFields?: RecordGqlOperationGqlRecordFields;
  skipPostOptimisticEffect?: boolean;
  shouldMatchRootQueryFilter?: boolean;
};

export type UseCreateOneRecordPortResult<
  CreatedObjectRecord extends ObjectRecord,
> = {
  createOneRecord: (
    recordInput: Partial<CreatedObjectRecord>,
  ) => Promise<CreatedObjectRecord>;
  loading: boolean;
};

export type CoreConnectedAccount = Omit<
  ConnectedAccount,
  'messageChannels' | 'calendarChannels'
>;

export type UseMyConnectedAccountsPortResult = {
  accounts: CoreConnectedAccount[];
  loading: boolean;
};

export type UseMyMessageChannelsPortResult = {
  channels: MessageChannel[];
  loading: boolean;
};

export type UseMyCalendarChannelsPortResult = {
  channels: CalendarChannel[];
  loading: boolean;
};

export type UseBillingPortalSessionPortResult = {
  getBillingPortalSession: (variables: {
    returnUrlPath: string;
  }) => Promise<{ url?: string }>;
  loading: boolean;
};

export type AuthOperationResult<TData> = {
  data?: TData | null;
  error?: Error;
};

export type AuthPortOperations = {
  checkUserExistsData?: CheckUserExistsQuery;
  checkUserExistsQuery: (options?: {
    variables?: CheckUserExistsQueryVariables;
  }) => Promise<AuthOperationResult<CheckUserExistsQuery>>;
  getLoginTokenFromCredentials: (options: {
    variables: GetLoginTokenFromCredentialsMutationVariables;
  }) => Promise<AuthOperationResult<GetLoginTokenFromCredentialsMutation>>;
  signIn: (options: {
    variables: SignInMutationVariables;
    onCompleted?: () => Promise<void> | void;
    onError?: (error: Error) => void;
  }) => Promise<AuthOperationResult<SignInMutation>>;
  signUp: (options: {
    variables: SignUpMutationVariables;
  }) => Promise<AuthOperationResult<SignUpMutation>>;
  signUpInWorkspace: (options: {
    variables: SignUpInWorkspaceMutationVariables;
  }) => Promise<AuthOperationResult<SignUpInWorkspaceMutation>>;
  getAuthTokensFromLoginToken: (options: {
    variables: GetAuthTokensFromLoginTokenMutationVariables;
  }) => Promise<AuthOperationResult<GetAuthTokensFromLoginTokenMutation>>;
  verifyEmailAndGetLoginToken: (options: {
    variables: VerifyEmailAndGetLoginTokenMutationVariables;
  }) => Promise<AuthOperationResult<VerifyEmailAndGetLoginTokenMutation>>;
  verifyEmailAndGetWorkspaceAgnosticToken: (options: {
    variables: VerifyEmailAndGetWorkspaceAgnosticTokenMutationVariables;
  }) => Promise<
    AuthOperationResult<VerifyEmailAndGetWorkspaceAgnosticTokenMutation>
  >;
  getAuthTokensFromOtp: (options: {
    variables: GetAuthTokensFromOtpMutationVariables;
  }) => Promise<AuthOperationResult<GetAuthTokensFromOtpMutation>>;
  signOut: () => Promise<AuthOperationResult<SignOutMutation>>;
  loadWorkspaceCreationDefaults: () => Promise<unknown>;
};

export type DataPort = {
  useFindManyRecords: <T extends ObjectRecord = ObjectRecord>(
    params: UseFindManyRecordsPortParams<T>,
  ) => UseFindManyRecordsPortResult<T>;
  useCreateOneRecord: <CreatedObjectRecord extends ObjectRecord = ObjectRecord>(
    params: UseCreateOneRecordPortParams,
  ) => UseCreateOneRecordPortResult<CreatedObjectRecord>;
  useMyConnectedAccounts: () => UseMyConnectedAccountsPortResult;
  useMyMessageChannels: () => UseMyMessageChannelsPortResult;
  useMyCalendarChannels: () => UseMyCalendarChannelsPortResult;
  useBillingPortalSession: () => UseBillingPortalSessionPortResult;
  useAuthOperations: () => AuthPortOperations;
};
