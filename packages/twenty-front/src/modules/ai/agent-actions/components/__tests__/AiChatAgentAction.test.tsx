import { type MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ToolUIPart } from 'ai';
import { Provider as JotaiProvider } from 'jotai';
import { SOURCE_LOCALE } from 'twenty-shared/translations';
import { ToastProvider } from 'twenty-ui/components';
import { ThemeProvider } from 'twenty-ui/theme';
import { vi } from 'vite-plus/test';

import { AiChatAgentAction } from '@/ai/agent-actions/components/AiChatAgentAction';
import { SEND_CHAT_MESSAGE } from '@/ai/graphql/mutations/sendChatMessage';
import { agentChatDisplayedThreadState } from '@/ai/states/agentChatDisplayedThreadState';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import {
  type AgentActionFieldsFragment,
  DecideAgentActionDocument,
  FindAgentActionDocument,
} from '~/generated-metadata/graphql';
import { messages as enMessages } from '~/locales/generated/en';

const THREAD_ID = '20202020-0000-4000-8000-000000000001';

const WAITING_AGENT_ACTION: AgentActionFieldsFragment = {
  __typename: 'AgentAction',
  id: '20202020-0000-4000-8000-000000000002',
  toolName: 'delete_many_companies',
  toolLabel: 'Delete companies',
  arguments: { filter: { name: { eq: 'Acme' } } },
  affectedRecordCount: 3,
  affectedRecordNames: ['Acme Ningbo', 'Acme Hamburg'],
  status: 'AWAITING_APPROVAL',
  outcome: null,
  canDecide: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  decidedAt: null,
  expiresAt: '2026-01-02T00:00:00.000Z',
};

vi.mock('@/ai/components/ToolStepRenderer', () => ({
  ToolStepRenderer: () => <div>Tool step</div>,
}));

vi.mock('@/ai/hooks/useAgentChatModelId', () => ({
  useAgentChatModelId: () => ({ modelIdForRequest: undefined }),
}));

const mockFind = (
  agentAction: AgentActionFieldsFragment | null,
): MockLink.MockedResponse => ({
  request: {
    query: FindAgentActionDocument,
    variables: { id: WAITING_AGENT_ACTION.id },
  },
  result: { data: { agentAction } },
});

const mockDecision = (
  isApproved: boolean,
  text: string,
): {
  mocks: MockLink.MockedResponse[];
  sendMessage: ReturnType<typeof vi.fn>;
} => {
  const sendMessage = vi.fn(() => ({
    data: {
      sendChatMessage: { messageId: 'message', queued: false, streamId: null },
    },
  }));

  return {
    sendMessage,
    mocks: [
      {
        request: {
          query: DecideAgentActionDocument,
          variables: { id: WAITING_AGENT_ACTION.id, isApproved },
        },
        result: {
          data: {
            decideAgentAction: {
              ...WAITING_AGENT_ACTION,
              status: isApproved ? 'APPROVED' : 'REJECTED',
              canDecide: false,
            },
          },
        },
      },
      {
        request: {
          query: SEND_CHAT_MESSAGE,
          variables: (variables) =>
            variables.threadId === THREAD_ID && variables.text === text,
        },
        result: sendMessage,
      },
    ],
  };
};

const renderAgentAction = (mocks: MockLink.MockedResponse[]) => {
  jotaiStore.set(agentChatDisplayedThreadState.atom, THREAD_ID);

  return render(
    <JotaiProvider store={jotaiStore}>
      <I18nProvider i18n={i18n}>
        <ThemeProvider colorScheme="light">
          <ToastProvider>
            <MockedProvider mocks={mocks}>
              <AiChatAgentAction
                agentActionId={WAITING_AGENT_ACTION.id}
                toolPart={{} as ToolUIPart}
                isStreaming={false}
              />
            </MockedProvider>
          </ToastProvider>
        </ThemeProvider>
      </I18nProvider>
    </JotaiProvider>,
  );
};

describe('AiChatAgentAction', () => {
  beforeAll(() => {
    i18n.load({ [SOURCE_LOCALE]: enMessages });
    i18n.activate(SOURCE_LOCALE);
  });

  it('should show exactly what will happen before asking for a decision', async () => {
    renderAgentAction([mockFind(WAITING_AGENT_ACTION)]);

    expect(await screen.findByText('Delete companies')).toBeVisible();
    expect(screen.getByText(/affects 3 records/)).toBeVisible();
    expect(
      screen.getByText('Acme Ningbo, Acme Hamburg and 1 more'),
    ).toBeVisible();
    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled();
  });

  it.each([
    [
      'Approve',
      true,
      'I approved "Delete companies". Go ahead.',
      'Approved, not run yet',
    ],
    [
      'Reject',
      false,
      'I rejected "Delete companies". Do not do it.',
      'Rejected',
    ],
  ])(
    'should record %s and tell the agent',
    async (buttonName, isApproved, text, expectedStatus) => {
      const { mocks, sendMessage } = mockDecision(isApproved, text);

      renderAgentAction([mockFind(WAITING_AGENT_ACTION), ...mocks]);

      await userEvent.click(
        await screen.findByRole('button', { name: buttonName }),
      );

      expect(await screen.findByText(expectedStatus)).toBeVisible();
      await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1));
      expect(
        screen.queryByRole('button', { name: 'Approve' }),
      ).not.toBeInTheDocument();
    },
  );

  it('should offer no decision to someone who cannot see the request', async () => {
    renderAgentAction([mockFind(null)]);

    expect(await screen.findByText('Tool step')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
