import { type MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { assertUnreachable } from 'twenty-shared/utils';

import { CustomException } from 'src/utils/custom-exception';

export const WorkflowCommonExceptionCode = {
  OBJECT_METADATA_NOT_FOUND: 'OBJECT_METADATA_NOT_FOUND',
} as const;

export type WorkflowCommonExceptionCode =
  (typeof WorkflowCommonExceptionCode)[keyof typeof WorkflowCommonExceptionCode];

const getWorkflowCommonExceptionUserFriendlyMessage = (
  code: WorkflowCommonExceptionCode,
) => {
  switch (code) {
    case WorkflowCommonExceptionCode.OBJECT_METADATA_NOT_FOUND:
      return msg`Object metadata not found.`;
    default:
      assertUnreachable(code);
  }
};

export class WorkflowCommonException extends CustomException<WorkflowCommonExceptionCode> {
  constructor(
    message: string,
    code: WorkflowCommonExceptionCode,
    { userFriendlyMessage }: { userFriendlyMessage?: MessageDescriptor } = {},
  ) {
    super(message, code, {
      userFriendlyMessage:
        userFriendlyMessage ??
        getWorkflowCommonExceptionUserFriendlyMessage(code),
    });
  }
}
