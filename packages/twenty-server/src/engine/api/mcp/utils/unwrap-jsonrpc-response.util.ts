import { ProtocolError } from '@modelcontextprotocol/server';
import { isDefined } from 'twenty-shared/utils';
import { z } from 'zod';

import { JSON_RPC_ERROR_CODE } from 'src/engine/api/mcp/constants/json-rpc-error-code.const';

const jsonRpcErrorResponseSchema = z.object({
  error: z.object({ code: z.number().int(), message: z.string() }),
});

export const unwrapJsonRpcResponse = <TResult>(
  response: Record<string, unknown> | null,
): TResult => {
  const parsedError = jsonRpcErrorResponseSchema.safeParse(response);

  if (parsedError.success) {
    throw new ProtocolError(
      parsedError.data.error.code,
      parsedError.data.error.message,
    );
  }

  if (!isDefined(response?.result)) {
    throw new ProtocolError(
      JSON_RPC_ERROR_CODE.INTERNAL_ERROR,
      'Request produced no result',
    );
  }

  return response.result as TResult;
};
