import { useMutation } from '@apollo/client/react';
import { useState } from 'react';
import { type AgentActionStatus } from 'twenty-shared/ai';
import { useToast } from 'twenty-ui/components';

import { getToastOptionsFromError } from '@/error-handler/utils/getToastOptionsFromError';
import { DecideAgentActionDocument } from '~/generated-metadata/graphql';

type AgentActionDecision = Extract<AgentActionStatus, 'APPROVED' | 'REJECTED'>;

export const useDecideAgentAction = ({
  onDecided,
}: {
  onDecided?: (decision: AgentActionDecision) => Promise<void>;
} = {}) => {
  const { enqueueToast } = useToast();
  const [decideAgentAction] = useMutation(DecideAgentActionDocument);
  const [pendingDecision, setPendingDecision] =
    useState<AgentActionDecision | null>(null);

  const decide = async (id: string, decision: AgentActionDecision) => {
    setPendingDecision(decision);

    try {
      await decideAgentAction({
        variables: { id, isApproved: decision === 'APPROVED' },
      });
      await onDecided?.(decision);
    } catch (error) {
      enqueueToast(getToastOptionsFromError({ error }));
    } finally {
      setPendingDecision(null);
    }
  };

  return { decide, pendingDecision };
};
