import { type AgentActionStatus } from 'twenty-shared/ai';

import { type AgentActionEntity } from 'src/engine/core-modules/agent-action/entities/agent-action.entity';

export const getCurrentAgentActionStatus = ({
  status,
  expiresAt,
}: Pick<AgentActionEntity, 'status' | 'expiresAt'>): AgentActionStatus =>
  (status === 'AWAITING_APPROVAL' || status === 'APPROVED') &&
  expiresAt !== null &&
  expiresAt <= new Date()
    ? 'EXPIRED'
    : status;
