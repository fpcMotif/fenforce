import { gql } from '@apollo/client';

import { AGENT_ACTION_FRAGMENT } from '@/ai/graphql/fragments/agentActionFragment';

export const FIND_AGENT_ACTION = gql`
  ${AGENT_ACTION_FRAGMENT}
  query FindAgentAction($id: UUID!) {
    agentAction(id: $id) {
      ...AgentActionFields
    }
  }
`;
