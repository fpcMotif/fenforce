import { type MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { assertUnreachable } from 'twenty-shared/utils';

import { CustomException } from 'src/utils/custom-exception';

export const WorkflowQueryValidationExceptionCode = {
  FORBIDDEN: 'FORBIDDEN',
} as const;

export type WorkflowQueryValidationExceptionCode =
  (typeof WorkflowQueryValidationExceptionCode)[keyof typeof WorkflowQueryValidationExceptionCode];

const getWorkflowQueryValidationExceptionUserFriendlyMessage = (
  code: WorkflowQueryValidationExceptionCode,
) => {
  switch (code) {
    case WorkflowQueryValidationExceptionCode.FORBIDDEN:
      return msg`You do not have permission to perform this workflow action.`;
    default:
      assertUnreachable(code);
  }
};

export class WorkflowQueryValidationException extends CustomException<WorkflowQueryValidationExceptionCode> {
  constructor(
    message: string,
    code: WorkflowQueryValidationExceptionCode,
    { userFriendlyMessage }: { userFriendlyMessage?: MessageDescriptor } = {},
  ) {
    super(message, code, {
      userFriendlyMessage:
        userFriendlyMessage ??
        getWorkflowQueryValidationExceptionUserFriendlyMessage(code),
    });
  }
}
