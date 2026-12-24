import { type AgentActionStatus } from 'twenty-shared/ai';

export const isAgentActionSettled = (status: string): boolean =>
  !(
    ['AWAITING_APPROVAL', 'APPROVED', 'EXECUTING'] satisfies AgentActionStatus[]
  ).some((openStatus) => openStatus === status);
