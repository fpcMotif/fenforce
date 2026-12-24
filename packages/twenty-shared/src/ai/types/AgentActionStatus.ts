import { type AGENT_ACTION_AWAITING_APPROVAL_STATUS } from '@/ai/constants/agent-action-awaiting-approval-status.const';

export type AgentActionStatus =
  | typeof AGENT_ACTION_AWAITING_APPROVAL_STATUS
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'EXECUTING'
  | 'SUCCEEDED'
  | 'FAILED';
