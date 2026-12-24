import { jsonSchema } from 'ai';
import { type JSONSchema7 } from 'json-schema';
import { isDefined } from 'twenty-shared/utils';
import { z } from 'zod';

import { type ToolRegistryService } from 'src/engine/core-modules/tool-provider/services/tool-registry.service';
import { type ToolContext } from 'src/engine/core-modules/tool-provider/types/tool-context.type';
import { parseExecuteToolInput } from 'src/engine/core-modules/tool-provider/utils/parse-execute-tool-input.util';
import { type ToolOutput } from 'src/engine/core-modules/tool/types/tool-output.type';

export const EXECUTE_TOOL_TOOL_NAME = 'execute_tool';
export const EXECUTE_READ_TOOL_TOOL_NAME = 'execute_read_tool';

const EXECUTE_TOOL_DESCRIPTION =
  'Execute a tool by name with arguments. Call learn_tools first to discover the required input schema.';
const EXECUTE_READ_TOOL_DESCRIPTION =
  'Read records: runs find_many_{objects}, find_one_{object} or group_by_{objects} and can never change data. Use this for every record read, and execute_tool for everything else. Call learn_tools first to discover the required input schema.';

const executeToolInputZodSchema = z.object({
  toolName: z.string().describe('Tool name, as confirmed by learn_tools.'),
  arguments: z
    .record(z.string(), z.unknown())
    .describe('Arguments matching the schema returned by learn_tools.'),
});

export type ExecuteToolInput = z.infer<typeof executeToolInputZodSchema>;

export const executeToolInputSchema = jsonSchema<ExecuteToolInput>(
  () => {
    const schema = z.toJSONSchema(executeToolInputZodSchema, {
      target: 'draft-7',
      io: 'input',
    }) as JSONSchema7;

    schema.additionalProperties = false;

    return schema;
  },
  {
    validate: async (value) => {
      const result = await z.safeParseAsync(executeToolInputZodSchema, value);

      return result.success
        ? { success: true, value: result.data }
        : { success: false, error: result.error };
    },
  },
);

// All invocations route through the registry — there is no fast path for
// preloaded or native tools. Native tools are exposed to the model directly
// via the top-level ToolSet passed to streamText, not through this meta-tool.
export const createExecuteToolTool = (
  toolRegistry: ToolRegistryService,
  context: ToolContext,
  options?: {
    isToolAllowed?: (toolName: string) => boolean;
    compactOutput?: boolean;
    spillLargeOutput?: boolean;
    omitRecordReferences?: boolean;
    readOnly?: boolean;
  },
) => ({
  description:
    options?.readOnly === true
      ? EXECUTE_READ_TOOL_DESCRIPTION
      : EXECUTE_TOOL_DESCRIPTION,
  inputSchema: executeToolInputSchema,
  execute: async (parameters: ExecuteToolInput): Promise<ToolOutput> => {
    const input = parseExecuteToolInput(parameters);

    if (!isDefined(input)) {
      return {
        success: false,
        message: 'Invalid tool call',
        error:
          'Expected { "toolName": string, "arguments": object }, for example { "toolName": "find_many_companies", "arguments": { "select": ["name"], "limit": 10 } }.',
      };
    }

    const { toolName, arguments: args } = input;

    if (options?.isToolAllowed?.(toolName) === false) {
      return {
        success: false,
        message: `Tool "${toolName}" is not available`,
        error: `Tool "${toolName}" is not available in this context and cannot be called here. Do not retry it.`,
      };
    }

    const { recordReferences, ...output } =
      await toolRegistry.resolveAndExecute(toolName, args, context, {
        compactOutput: options?.compactOutput,
        spillLargeOutput: options?.spillLargeOutput,
        readOnly: options?.readOnly,
      });

    // A model retries a rejected call blindly unless it is told where the
    // accepted fields and values are listed.
    const shouldPointToSchema =
      !output.success &&
      isDefined(output.error) &&
      !output.error.includes('learn_tools') &&
      !output.error.includes('execute_tool');

    return {
      ...output,
      ...(shouldPointToSchema && {
        error: `${output.error}\nIf the arguments may be wrong, call learn_tools with ["${toolName}"] to see the accepted fields and values.`,
      }),
      ...(isDefined(recordReferences) &&
        options?.omitRecordReferences !== true && { recordReferences }),
    };
  },
});
