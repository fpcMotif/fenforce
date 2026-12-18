export type WorkflowLogicFunctionTabIdType = 'code' | 'test';

export const WorkflowLogicFunctionTabId = {
  CODE: 'code',
  TEST: 'test',
} as const;

export type WorkflowLogicFunctionTabId =
  (typeof WorkflowLogicFunctionTabId)[keyof typeof WorkflowLogicFunctionTabId];
