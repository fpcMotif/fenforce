import { useApolloClient } from '@apollo/client/react';
import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { type AgentActionStatus } from 'twenty-shared/ai';
import { isDefined } from 'twenty-shared/utils';
import { v4 } from 'uuid';

import { AGENT_CHAT_INSTANCE_ID } from '@/ai/constants/AgentChatInstanceId';
import { AGENT_CHAT_REFETCH_MESSAGES_EVENT_NAME } from '@/ai/constants/AgentChatRefetchMessagesEventName';
import { SEND_CHAT_MESSAGE } from '@/ai/graphql/mutations/sendChatMessage';
import { useAgentChatModelId } from '@/ai/hooks/useAgentChatModelId';
import { agentChatDisplayedThreadState } from '@/ai/states/agentChatDisplayedThreadState';
import { agentChatIsAwaitingFirstChunkComponentFamilyState } from '@/ai/states/agentChatIsAwaitingFirstChunkComponentFamilyState';
import { dispatchBrowserEvent } from '@/browser-event/utils/dispatchBrowserEvent';

// The agent stopped to wait, so it needs a message to pick the work up again.
// Sent directly, since going through the composer would overwrite a draft.
export const useSendAgentActionDecisionToChat = () => {
  const apolloClient = useApolloClient();
  const store = useStore();
  const { modelIdForRequest } = useAgentChatModelId();

  const sendAgentActionDecisionToChat = async (
    toolLabel: string,
    decision: Extract<AgentActionStatus, 'APPROVED' | 'REJECTED'>,
  ) => {
    const threadId = store.get(agentChatDisplayedThreadState.atom);

    if (!isDefined(threadId)) {
      return;
    }

    const isAwaitingFirstChunkAtom =
      agentChatIsAwaitingFirstChunkComponentFamilyState.atomFamily({
        instanceId: AGENT_CHAT_INSTANCE_ID,
        familyKey: { threadId },
      });

    store.set(isAwaitingFirstChunkAtom, true);

    try {
      const { data } = await apolloClient.mutate<{
        sendChatMessage: { queued: boolean };
      }>({
        mutation: SEND_CHAT_MESSAGE,
        variables: {
          threadId,
          text:
            decision === 'APPROVED'
              ? t`I approved "${toolLabel}". Go ahead.`
              : t`I rejected "${toolLabel}". Do not do it.`,
          messageId: v4(),
          modelId: modelIdForRequest ?? undefined,
        },
      });

      if (data?.sendChatMessage.queued === true) {
        store.set(isAwaitingFirstChunkAtom, false);
      }

      dispatchBrowserEvent(AGENT_CHAT_REFETCH_MESSAGES_EVENT_NAME);
    } catch (error) {
      store.set(isAwaitingFirstChunkAtom, false);

      throw error;
    }
  };

  return { sendAgentActionDecisionToChat };
};
