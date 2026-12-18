export type WorkflowRunTabIdType = 'node' | 'input' | 'output' | 'logs';

export const WorkflowRunTabId = {
  NODE: 'node',
  INPUT: 'input',
  OUTPUT: 'output',
  LOGS: 'logs',
} as const;

export type WorkflowRunTabId =
  (typeof WorkflowRunTabId)[keyof typeof WorkflowRunTabId];
