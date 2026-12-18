import {
  useApolloClient,
  useLazyQuery,
  useMutation,
} from '@apollo/client/react';
import { useCallback } from 'react';

import { type AuthPortOperations } from '@/ports/data/types/DataPort';
import {
  CheckUserExistsDocument,
  GetAuthTokensFromLoginTokenDocument,
  GetAuthTokensFromOtpDocument,
  GetLoginTokenFromCredentialsDocument,
  GetWorkspaceCreationDefaultsDocument,
  SignInDocument,
  SignOutDocument,
  SignUpDocument,
  SignUpInWorkspaceDocument,
  VerifyEmailAndGetLoginTokenDocument,
  VerifyEmailAndGetWorkspaceAgnosticTokenDocument,
} from '~/generated-metadata/graphql';

export const useApolloAuthOperations = (): AuthPortOperations => {
  const apolloClient = useApolloClient();

  const [getLoginTokenFromCredentialsMutation] = useMutation(
    GetLoginTokenFromCredentialsDocument,
  );
  const [signInMutation] = useMutation(SignInDocument);
  const [signUpMutation] = useMutation(SignUpDocument);
  const [signUpInWorkspaceMutation] = useMutation(SignUpInWorkspaceDocument);
  const [getAuthTokensFromLoginTokenMutation] = useMutation(
    GetAuthTokensFromLoginTokenDocument,
  );
  const [verifyEmailAndGetLoginTokenMutation] = useMutation(
    VerifyEmailAndGetLoginTokenDocument,
  );
  const [verifyEmailAndGetWorkspaceAgnosticTokenMutation] = useMutation(
    VerifyEmailAndGetWorkspaceAgnosticTokenDocument,
  );
  const [getAuthTokensFromOtpMutation] = useMutation(
    GetAuthTokensFromOtpDocument,
  );
  const [signOutMutation] = useMutation(SignOutDocument);
  const [checkUserExistsQuery, { data: checkUserExistsData }] = useLazyQuery(
    CheckUserExistsDocument,
  );

  const loadWorkspaceCreationDefaults = useCallback(
    () =>
      apolloClient.query({
        query: GetWorkspaceCreationDefaultsDocument,
      }),
    [apolloClient],
  );

  return {
    checkUserExistsData,
    checkUserExistsQuery: (options) =>
      checkUserExistsQuery({
        variables: options?.variables as never,
      }),
    getLoginTokenFromCredentials: (options) =>
      getLoginTokenFromCredentialsMutation(options),
    signIn: (options) => signInMutation(options),
    signUp: (options) => signUpMutation(options),
    signUpInWorkspace: (options) => signUpInWorkspaceMutation(options),
    getAuthTokensFromLoginToken: (options) =>
      getAuthTokensFromLoginTokenMutation(options),
    verifyEmailAndGetLoginToken: (options) =>
      verifyEmailAndGetLoginTokenMutation(options),
    verifyEmailAndGetWorkspaceAgnosticToken: (options) =>
      verifyEmailAndGetWorkspaceAgnosticTokenMutation(options),
    getAuthTokensFromOtp: (options) => getAuthTokensFromOtpMutation(options),
    signOut: () => signOutMutation(),
    loadWorkspaceCreationDefaults,
  };
};
