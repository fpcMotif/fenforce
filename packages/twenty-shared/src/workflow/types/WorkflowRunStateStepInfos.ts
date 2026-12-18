import { type workflowRunStateStepInfoSchema } from '@/workflow/schemas/workflow-run-state-step-info-schema';
import { type workflowRunStateStepInfosSchema } from '@/workflow/schemas/workflow-run-state-step-infos-schema';
import type z from 'zod';

export const StepStatus = {
  NOT_STARTED: 'NOT_STARTED',
  RUNNING: 'RUNNING',
  SUCCESS: 'SUCCESS',
  STOPPED: 'STOPPED',
  FAILED: 'FAILED',
  FAILED_SAFELY: 'FAILED_SAFELY',
  PENDING: 'PENDING',
  SKIPPED: 'SKIPPED',
} as const;

export type StepStatus = (typeof StepStatus)[keyof typeof StepStatus];

export type WorkflowRunStepInfo = z.infer<
  typeof workflowRunStateStepInfoSchema
>;

export type WorkflowRunStepInfos = z.infer<
  typeof workflowRunStateStepInfosSchema
>;
