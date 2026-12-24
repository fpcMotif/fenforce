import { gql } from '@apollo/client';

export const AGENT_ACTION_FRAGMENT = gql`
  fragment AgentActionFields on AgentAction {
    id
    toolName
    toolLabel
    arguments
    affectedRecordCount
    affectedRecordNames
    status
    outcome
    canDecide
    createdAt
    decidedAt
    expiresAt
  }
`;
