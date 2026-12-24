import { type ToolOutput } from 'src/engine/core-modules/tool/types/tool-output.type';

// The result body can hold whole records; the audit trail keeps the outcome and
// which records it touched.
export const toRecordedToolOutput = ({
  success,
  message,
  error,
  recordReferences,
}: ToolOutput): ToolOutput => ({
  success,
  message,
  ...(error !== undefined && { error }),
  ...(recordReferences !== undefined && { recordReferences }),
});
