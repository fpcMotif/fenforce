import { gql } from '@apollo/client';

import { AGENT_ACTION_FRAGMENT } from '@/ai/graphql/fragments/agentActionFragment';

export const DECIDE_AGENT_ACTION = gql`
  ${AGENT_ACTION_FRAGMENT}
  mutation DecideAgentAction($id: UUID!, $isApproved: Boolean!) {
    decideAgentAction(id: $id, isApproved: $isApproved) {
      ...AgentActionFields
    }
  }
`;
