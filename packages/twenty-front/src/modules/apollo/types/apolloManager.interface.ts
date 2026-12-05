import { type ApolloClient } from '@apollo/client';

import { type CurrentWorkspaceMember } from '@/auth/states/currentWorkspaceMemberState';

export type ApolloManager = {
  getClient(): ApolloClient;
  updateWorkspaceMember(workspaceMember: CurrentWorkspaceMember | null): void;
};
