import { type AgentActionPrincipal } from 'src/engine/core-modules/agent-action/types/agent-action-principal.type';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';

export const getAgentActionPrincipal = ({
  authContext,
  threadId,
}: {
  authContext?: WorkspaceAuthContext;
  threadId?: string;
}): AgentActionPrincipal => {
  const userWorkspaceId =
    authContext?.type === 'user' ? authContext.userWorkspaceId : null;
  const apiKeyId =
    authContext?.type === 'apiKey' ? authContext.apiKey.id : null;
  const applicationId =
    authContext?.type === 'user' || authContext?.type === 'application'
      ? (authContext.application?.id ?? null)
      : null;

  return {
    principalKey: [
      authContext?.type ?? 'system',
      userWorkspaceId ?? apiKeyId ?? '',
      applicationId ?? '',
      threadId ?? '',
    ].join(':'),
    userWorkspaceId,
    apiKeyId,
    applicationId,
    threadId: threadId ?? null,
  };
};
