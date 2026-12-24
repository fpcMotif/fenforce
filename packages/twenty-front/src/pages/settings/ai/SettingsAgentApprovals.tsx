import { useQuery } from '@apollo/client/react';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath, isNonEmptyArray } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components';
import { themeCssVariables } from 'twenty-ui/theme';

import { AgentActionCard } from '@/ai/agent-actions/components/AgentActionCard';
import { AGENT_ACTION_POLL_INTERVAL_MS } from '@/ai/agent-actions/constants/AgentActionPollIntervalMs';
import { ToastOnQueryErrorEffect } from '@/apollo/components/ToastOnQueryErrorEffect';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { FindAgentActionsDocument } from '~/generated-metadata/graphql';

const StyledList = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
`;

const StyledEmptyMessage = styled.span`
  color: ${themeCssVariables.font.color.tertiary};
  font-size: ${themeCssVariables.font.size.md};
`;

export const SettingsAgentApprovals = () => {
  const { t } = useLingui();
  const { data, loading, error } = useQuery(FindAgentActionsDocument, {
    fetchPolicy: 'cache-and-network',
    pollInterval: AGENT_ACTION_POLL_INTERVAL_MS,
  });

  const agentActions = data?.agentActions ?? [];
  const waitingAgentActions = agentActions.filter(({ canDecide }) => canDecide);
  const pastAgentActions = agentActions.filter(({ canDecide }) => !canDecide);

  return (
    <SettingsPageLayout
      title={t`Agent approvals`}
      links={[
        {
          children: t`User`,
          href: getSettingsPath(SettingsPath.ProfilePage),
        },
        { children: t`Agent approvals` },
      ]}
    >
      <SettingsPageContainer>
        <ToastOnQueryErrorEffect error={error} />
        <Section.Root>
          <Section.Header
            title={t`Waiting for you`}
            description={t`Nothing here happens until you approve it. An approval runs once, with exactly these details.`}
          />
          <StyledList>
            {waitingAgentActions.map((agentAction) => (
              <AgentActionCard key={agentAction.id} agentAction={agentAction} />
            ))}
            {!loading && !isNonEmptyArray(waitingAgentActions) && (
              <StyledEmptyMessage>{t`Nothing is waiting.`}</StyledEmptyMessage>
            )}
          </StyledList>
        </Section.Root>
        <Section.Root>
          <Section.Header
            title={t`History`}
            description={t`What AI agents did or asked to do for you, newest first.`}
          />
          <StyledList>
            {pastAgentActions.map((agentAction) => (
              <AgentActionCard key={agentAction.id} agentAction={agentAction} />
            ))}
            {!loading && !isNonEmptyArray(pastAgentActions) && (
              <StyledEmptyMessage>{t`No agent actions yet.`}</StyledEmptyMessage>
            )}
          </StyledList>
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
