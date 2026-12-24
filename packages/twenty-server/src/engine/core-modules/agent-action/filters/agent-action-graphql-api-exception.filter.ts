import { Catch, type ExceptionFilter } from '@nestjs/common';

import { assertUnreachable } from 'twenty-shared/utils';

import {
  AgentActionException,
  AgentActionExceptionCode,
} from 'src/engine/core-modules/agent-action/exceptions/agent-action.exception';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from 'src/engine/core-modules/graphql/utils/graphql-errors.util';

@Catch(AgentActionException)
export class AgentActionGraphqlApiExceptionFilter implements ExceptionFilter {
  catch(exception: AgentActionException) {
    switch (exception.code) {
      case AgentActionExceptionCode.AGENT_ACTION_NOT_FOUND:
        throw new NotFoundError(exception);
      case AgentActionExceptionCode.AGENT_ACTION_NOT_AWAITING_APPROVAL:
        throw new ConflictError(exception);
      case AgentActionExceptionCode.BROWSER_SESSION_REQUIRED:
        throw new ForbiddenError(exception);
      default:
        return assertUnreachable(exception.code);
    }
  }
}
