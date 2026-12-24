import { useQuery } from '@apollo/client/react';
import { type DynamicToolUIPart, type ToolUIPart } from 'ai';
import { useState } from 'react';
import { isDefined } from 'twenty-shared/utils';

import { AgentActionCard } from '@/ai/agent-actions/components/AgentActionCard';
import { AGENT_ACTION_POLL_INTERVAL_MS } from '@/ai/agent-actions/constants/AgentActionPollIntervalMs';
import { useSendAgentActionDecisionToChat } from '@/ai/agent-actions/hooks/useSendAgentActionDecisionToChat';
import { isAgentActionSettled } from '@/ai/agent-actions/utils/isAgentActionSettled';
import { ToolStepRenderer } from '@/ai/components/ToolStepRenderer';
import { FindAgentActionDocument } from '~/generated-metadata/graphql';

type AiChatAgentActionProps = {
  agentActionId: string;
  toolPart: ToolUIPart | DynamicToolUIPart;
  isStreaming: boolean;
};

export const AiChatAgentAction = ({
  agentActionId,
  toolPart,
  isStreaming,
}: AiChatAgentActionProps) => {
  const { sendAgentActionDecisionToChat } = useSendAgentActionDecisionToChat();
  const [isSettled, setIsSettled] = useState(false);
  const { data } = useQuery(FindAgentActionDocument, {
    variables: { id: agentActionId },
    fetchPolicy: 'cache-and-network',
    pollInterval: isSettled ? 0 : AGENT_ACTION_POLL_INTERVAL_MS,
  });
  const agentAction = data?.agentAction;

  if (
    isDefined(agentAction) &&
    isSettled !== isAgentActionSettled(agentAction.status)
  ) {
    setIsSettled(!isSettled);
  }

  // Someone else reading a shared chat cannot see or decide on the request.
  if (!isDefined(agentAction)) {
    return <ToolStepRenderer toolPart={toolPart} isStreaming={isStreaming} />;
  }

  return (
    <AgentActionCard
      agentAction={agentAction}
      onDecided={(decision) =>
        sendAgentActionDecisionToChat(agentAction.toolLabel, decision)
      }
    />
  );
};
