import { READ_ONLY_STATIC_TOOL_IDS } from 'src/engine/core-modules/agent-action/constants/read-only-static-tool-ids.constant';
import { RECORDED_STATIC_TOOL_IDS } from 'src/engine/core-modules/agent-action/constants/recorded-static-tool-ids.constant';
import { type AgentActionRisk } from 'src/engine/core-modules/agent-action/types/agent-action-risk.type';
import { type ToolExecutionRef } from 'src/engine/core-modules/tool-provider/types/tool-execution-ref.type';

// Anything not listed needs approval, so a tool added later is gated until
// someone decides otherwise.
export const classifyAgentActionRisk = (
  executionRef: ToolExecutionRef,
  args: Record<string, unknown>,
): AgentActionRisk => {
  switch (executionRef.kind) {
    case 'database_crud':
      switch (executionRef.operation) {
        case 'find_many':
        case 'find_one':
        case 'group_by':
          return 'READ_ONLY';
        case 'create_one':
        case 'create_many':
        case 'update_one':
          return 'RECORDED';
        default:
          return 'APPROVAL_REQUIRED';
      }
    case 'static':
      if (READ_ONLY_STATIC_TOOL_IDS.has(executionRef.toolId)) {
        return 'READ_ONLY';
      }

      // create_complete_workflow takes this flag to go live right away.
      if (args.activate === true) {
        return 'APPROVAL_REQUIRED';
      }

      return RECORDED_STATIC_TOOL_IDS.has(executionRef.toolId)
        ? 'RECORDED'
        : 'APPROVAL_REQUIRED';
    default:
      return 'APPROVAL_REQUIRED';
  }
};
