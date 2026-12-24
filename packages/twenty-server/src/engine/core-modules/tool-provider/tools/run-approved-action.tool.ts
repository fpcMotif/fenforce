import { RUN_APPROVED_ACTION_TOOL_NAME } from 'twenty-shared/ai';
import { z } from 'zod';

import { type ToolRegistryService } from 'src/engine/core-modules/tool-provider/services/tool-registry.service';
import { type ToolContext } from 'src/engine/core-modules/tool-provider/types/tool-context.type';
import { type ToolOutput } from 'src/engine/core-modules/tool/types/tool-output.type';

export { RUN_APPROVED_ACTION_TOOL_NAME };

export const runApprovedActionInputSchema = z.object({
  agentActionId: z
    .uuid()
    .describe('The agentActionId returned when the action needed approval.'),
});

export type RunApprovedActionInput = z.infer<
  typeof runApprovedActionInputSchema
>;

export const createRunApprovedActionTool = (
  toolRegistry: ToolRegistryService,
  context: ToolContext,
  options?: {
    isToolAllowed?: (toolName: string) => boolean;
    compactOutput?: boolean;
    spillLargeOutput?: boolean;
  },
) => ({
  description:
    'Run an action that a person approved, or check on one that is still waiting. It runs once, with exactly the arguments the person saw.',
  inputSchema: runApprovedActionInputSchema,
  execute: async ({
    agentActionId,
  }: RunApprovedActionInput): Promise<ToolOutput> =>
    toolRegistry.executeApprovedAction(agentActionId, context, options),
});
