import { isNonEmptyString, isObject } from '@sniptt/guards';

import { AGENT_ACTION_AWAITING_APPROVAL_STATUS } from '@/ai/constants/agent-action-awaiting-approval-status.const';

export const getAgentActionAwaitingApprovalId = (
  toolOutput: unknown,
): string | undefined => {
  if (!isObject(toolOutput) || !('result' in toolOutput)) {
    return undefined;
  }

  const { result } = toolOutput;

  if (
    !isObject(result) ||
    !('agentActionId' in result) ||
    !('agentActionStatus' in result) ||
    result.agentActionStatus !== AGENT_ACTION_AWAITING_APPROVAL_STATUS
  ) {
    return undefined;
  }

  return isNonEmptyString(result.agentActionId)
    ? result.agentActionId
    : undefined;
};
