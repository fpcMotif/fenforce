import { type MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { assertUnreachable } from 'twenty-shared/utils';

import { CustomException } from 'src/utils/custom-exception';

export enum AgentActionExceptionCode {
  AGENT_ACTION_NOT_FOUND = 'AGENT_ACTION_NOT_FOUND',
  AGENT_ACTION_NOT_AWAITING_APPROVAL = 'AGENT_ACTION_NOT_AWAITING_APPROVAL',
  BROWSER_SESSION_REQUIRED = 'BROWSER_SESSION_REQUIRED',
}

const getAgentActionExceptionUserFriendlyMessage = (
  code: AgentActionExceptionCode,
): MessageDescriptor => {
  switch (code) {
    case AgentActionExceptionCode.AGENT_ACTION_NOT_FOUND:
      return msg`This request does not exist or is not yours to decide.`;
    case AgentActionExceptionCode.AGENT_ACTION_NOT_AWAITING_APPROVAL:
      return msg`This request was already decided or has expired.`;
    case AgentActionExceptionCode.BROWSER_SESSION_REQUIRED:
      return msg`Sign in to the app to decide on this request.`;
    default:
      return assertUnreachable(code);
  }
};

export class AgentActionException extends CustomException<AgentActionExceptionCode> {
  constructor(message: string, code: AgentActionExceptionCode) {
    super(message, code, {
      userFriendlyMessage: getAgentActionExceptionUserFriendlyMessage(code),
    });
  }
}
