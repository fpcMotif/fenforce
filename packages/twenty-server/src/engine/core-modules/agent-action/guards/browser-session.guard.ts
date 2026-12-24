import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';

import { isDefined } from 'twenty-shared/utils';

import {
  AgentActionException,
  AgentActionExceptionCode,
} from 'src/engine/core-modules/agent-action/exceptions/agent-action.exception';
import { getRequest } from 'src/utils/extract-request';

// Agents can hold a user's bearer token: the code interpreter mints one, and
// OAuth clients get theirs. Only the session cookie proves a person is in the
// app, and authenticatedAt is set for that cookie alone.
@Injectable()
export class BrowserSessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = getRequest(context);

    if (
      !isDefined(request?.authenticatedAt) ||
      isDefined(request.application) ||
      isDefined(request.apiKey)
    ) {
      throw new AgentActionException(
        'Deciding on an agent action requires a browser session',
        AgentActionExceptionCode.BROWSER_SESSION_REQUIRED,
      );
    }

    return true;
  }
}
