import { styled } from '@linaria/react';
import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { isNonEmptyString } from '@sniptt/guards';
import { useState } from 'react';
import { type AgentActionStatus } from 'twenty-shared/ai';
import { isDefined, isNonEmptyArray } from 'twenty-shared/utils';
import { JsonTree } from 'twenty-ui/components';
import { IconCheck, IconShield, IconX } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

import { AgentActionStatusTag } from '@/ai/agent-actions/components/AgentActionStatusTag';
import { useDecideAgentAction } from '@/ai/agent-actions/hooks/useDecideAgentAction';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { type AgentActionFieldsFragment } from '~/generated-metadata/graphql';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';
import { dateLocaleState } from '~/localization/states/dateLocaleState';
import { beautifyPastDateRelativeToNow } from '~/utils/date-utils';

const StyledCard = styled.div`
  background: ${themeCssVariables.background.transparent.lighter};
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.sm};
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  min-width: 0;
  padding: ${themeCssVariables.spacing[3]};
`;

const StyledHeader = styled.div`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[2]};
`;

const StyledTitle = styled.span`
  color: ${themeCssVariables.font.color.primary};
  flex: 1;
  font-size: ${themeCssVariables.font.size.md};
  font-weight: ${themeCssVariables.font.weight.medium};
  min-width: 0;
  overflow-wrap: anywhere;
`;

const StyledDescription = styled.span`
  color: ${themeCssVariables.font.color.tertiary};
  font-size: ${themeCssVariables.font.size.sm};
  overflow-wrap: anywhere;
`;

const StyledRecordNames = styled.span`
  color: ${themeCssVariables.font.color.primary};
  font-size: ${themeCssVariables.font.size.sm};
  overflow-wrap: anywhere;
`;

const StyledArguments = styled.div`
  overflow-x: auto;

  ul {
    min-width: 0;
  }
`;

const StyledButtons = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
`;

type AgentActionCardProps = {
  agentAction: AgentActionFieldsFragment;
  onDecided?: (
    decision: Extract<AgentActionStatus, 'APPROVED' | 'REJECTED'>,
  ) => Promise<void>;
};

export const AgentActionCard = ({
  agentAction,
  onDecided,
}: AgentActionCardProps) => {
  const { t } = useLingui();
  const theme = useTheme();
  const { copyToClipboard } = useCopyToClipboard();
  const { localeCatalog } = useAtomStateValue(dateLocaleState);
  const { decide, pendingDecision } = useDecideAgentAction({ onDecided });
  const [hasRequestedDetails, setHasRequestedDetails] = useState(false);

  const {
    id,
    affectedRecordCount,
    affectedRecordNames,
    canDecide,
    outcome,
    toolName,
  } = agentAction;
  const hiddenRecordCount =
    (affectedRecordCount ?? 0) - affectedRecordNames.length;
  const requestedAt = beautifyPastDateRelativeToNow(
    agentAction.createdAt,
    localeCatalog,
  );
  const isDeciding = isDefined(pendingDecision);
  // Nobody should be able to approve without the exact arguments in view.
  const shouldShowArguments = canDecide || hasRequestedDetails;

  return (
    <StyledCard>
      <StyledHeader>
        <IconShield size={theme.icon.size.sm} />
        <StyledTitle>{agentAction.toolLabel}</StyledTitle>
        <AgentActionStatusTag status={agentAction.status} />
      </StyledHeader>
      <StyledDescription>
        {toolName} · {requestedAt}
        {isDefined(affectedRecordCount) &&
          ` · ${plural(affectedRecordCount, {
            one: 'affects # record',
            other: 'affects # records',
          })}`}
      </StyledDescription>
      {isNonEmptyArray(affectedRecordNames) && (
        <StyledRecordNames>
          {affectedRecordNames.join(', ')}
          {hiddenRecordCount > 0 && ` ${t`and ${hiddenRecordCount} more`}`}
        </StyledRecordNames>
      )}
      {isNonEmptyString(outcome) && (
        <StyledDescription>{outcome}</StyledDescription>
      )}
      {shouldShowArguments && (
        <StyledArguments>
          <JsonTree
            value={agentAction.arguments}
            shouldExpandNodeInitially={() => true}
            emptyArrayLabel={t`Empty Array`}
            emptyObjectLabel={t`Empty Object`}
            emptyStringLabel={t`[empty string]`}
            arrowButtonCollapsedLabel={t`Expand`}
            arrowButtonExpandedLabel={t`Collapse`}
            onNodeValueClick={copyToClipboard}
          />
        </StyledArguments>
      )}
      <StyledButtons>
        {canDecide ? (
          <>
            <Button
              size="sm"
              variant="solid"
              color="accent"
              startIcon={<IconCheck />}
              loading={pendingDecision === 'APPROVED'}
              disabled={isDeciding}
              onClick={() => void decide(id, 'APPROVED')}
            >
              {t`Approve`}
            </Button>
            <Button
              size="sm"
              startIcon={<IconX />}
              loading={pendingDecision === 'REJECTED'}
              disabled={isDeciding}
              onClick={() => void decide(id, 'REJECTED')}
            >
              {t`Reject`}
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setHasRequestedDetails(!hasRequestedDetails)}
          >
            {hasRequestedDetails ? t`Hide details` : t`Show details`}
          </Button>
        )}
      </StyledButtons>
    </StyledCard>
  );
};
