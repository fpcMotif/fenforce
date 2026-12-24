import { gql } from '@apollo/client';

import { AGENT_ACTION_FRAGMENT } from '@/ai/graphql/fragments/agentActionFragment';

export const FIND_AGENT_ACTIONS = gql`
  ${AGENT_ACTION_FRAGMENT}
  query FindAgentActions {
    agentActions {
      ...AgentActionFields
    }
  }
`;
