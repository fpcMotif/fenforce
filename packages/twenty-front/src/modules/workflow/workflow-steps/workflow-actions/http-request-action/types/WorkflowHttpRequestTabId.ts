export type WorkflowHttpRequestTabIdType = 'configuration' | 'test';

export const WorkflowHttpRequestTabId = {
  CONFIGURATION: 'configuration',
  TEST: 'test',
} as const;

export type WorkflowHttpRequestTabId =
  (typeof WorkflowHttpRequestTabId)[keyof typeof WorkflowHttpRequestTabId];
