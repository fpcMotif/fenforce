import { type StepResult, type ToolSet } from 'ai';
import { getAgentActionAwaitingApprovalId } from 'twenty-shared/ai';
import { isDefined } from 'twenty-shared/utils';

export const isLastStepAwaitingApproval = ({
  steps,
}: {
  steps: Pick<StepResult<ToolSet>, 'toolResults'>[];
}): boolean =>
  steps[steps.length - 1]?.toolResults.some(({ output }) =>
    isDefined(getAgentActionAwaitingApprovalId(output)),
  ) ?? false;
