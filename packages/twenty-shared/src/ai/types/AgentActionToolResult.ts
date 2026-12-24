import { type AgentActionStatus } from '@/ai/types/AgentActionStatus';

export type AgentActionToolResult = {
  agentActionId: string;
  agentActionStatus: AgentActionStatus;
};
