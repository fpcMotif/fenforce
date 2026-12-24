import { isString } from '@sniptt/guards';
import { z } from 'zod';

// Some models send the nested arguments as a JSON string.
const parseJsonString = (value: unknown): unknown => {
  if (!isString(value)) {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const executeToolCallSchema = z.object({
  toolName: z.string().min(1),
  arguments: z.preprocess(
    parseJsonString,
    z.record(z.string(), z.unknown()).optional(),
  ),
});

export const parseExecuteToolInput = (input: unknown) => {
  const parsed = executeToolCallSchema.safeParse(input);

  return parsed.success
    ? {
        toolName: parsed.data.toolName,
        arguments: parsed.data.arguments ?? {},
      }
    : undefined;
};
