import {
  type AgentActionToolResult,
  RUN_APPROVED_ACTION_TOOL_NAME,
} from 'twenty-shared/ai';
import { assertUnreachable } from 'twenty-shared/utils';

import { type AgentActionEntity } from 'src/engine/core-modules/agent-action/entities/agent-action.entity';
import { getCurrentAgentActionStatus } from 'src/engine/core-modules/agent-action/utils/get-current-agent-action-status.util';
import { type ToolOutput } from 'src/engine/core-modules/tool/types/tool-output.type';

export const buildAgentActionStatusOutput = (
  agentAction: AgentActionEntity,
): ToolOutput => {
  const agentActionStatus = getCurrentAgentActionStatus(agentAction);
  const result: AgentActionToolResult = {
    agentActionId: agentAction.id,
    agentActionStatus,
  };
  const { toolName, id } = agentAction;

  switch (agentActionStatus) {
    case 'AWAITING_APPROVAL':
      return {
        success: false,
        message: `"${toolName}" is waiting for a person to approve it. Nothing has changed yet.`,
        error: `Approval required. Tell the user to review it in the chat or under Settings > Agent approvals. You cannot approve it yourself. Once they approve, call ${RUN_APPROVED_ACTION_TOOL_NAME} with agentActionId "${id}".`,
        result,
      };
    case 'APPROVED':
      return {
        success: false,
        message: `"${toolName}" is approved but has not run yet.`,
        error: `Call ${RUN_APPROVED_ACTION_TOOL_NAME} with agentActionId "${id}" to run it once.`,
        result,
      };
    case 'REJECTED':
      return {
        success: false,
        message: `A person rejected "${toolName}". Nothing has changed.`,
        error:
          'Rejected. Do not request the same action again unless the user asks for it.',
        result,
      };
    case 'EXPIRED':
      return {
        success: false,
        message: `The approval request for "${toolName}" expired. Nothing has changed.`,
        error: 'Expired. Request the action again if it is still needed.',
        result,
      };
    case 'EXECUTING':
      return {
        success: false,
        message: `"${toolName}" was started, but its outcome is not known.`,
        error:
          'It may have taken effect. Read the affected data before deciding whether to request it again.',
        result,
      };
    case 'SUCCEEDED':
    case 'FAILED':
      return (
        agentAction.output ?? {
          success: agentActionStatus === 'SUCCEEDED',
          message: `"${toolName}" already ran.`,
          result,
        }
      );
    default:
      return assertUnreachable(agentActionStatus);
  }
};
