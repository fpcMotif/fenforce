import { toNodeHandler, toWebRequest } from '@modelcontextprotocol/node';
import {
  type CallToolResult,
  createMcpHandler,
  isLegacyRequest,
  type ListToolsResult,
  Server,
} from '@modelcontextprotocol/server';
import { type Request, type Response } from 'express';
import { isDefined } from 'twenty-shared/utils';

import { MCP_PROGRESS_NOTIFICATION_METHOD } from 'src/engine/api/mcp/constants/mcp-progress-notification.const';
import { MCP_SERVER_INFO } from 'src/engine/api/mcp/constants/mcp-server-info.const';
import { MCP_STATELESS_CACHE_HINT } from 'src/engine/api/mcp/constants/mcp-stateless-cache-hint.const';
import { type McpProtocolService } from 'src/engine/api/mcp/services/mcp-protocol.service';
import { type McpAuthContext } from 'src/engine/api/mcp/types/mcp-auth-context.type';
import { getProgressToken } from 'src/engine/api/mcp/utils/get-progress-token.util';
import { unwrapJsonRpcResponse } from 'src/engine/api/mcp/utils/unwrap-jsonrpc-response.util';

const DISCOVER_METHOD = 'server/discover';

type StatelessMcpContext = {
  authContext: McpAuthContext;
  mcpProtocolService: Pick<
    McpProtocolService,
    'handleMCPCoreQuery' | 'buildCallerInstructions'
  >;
};

const buildServer = async (
  method: string,
  { authContext, mcpProtocolService }: StatelessMcpContext,
): Promise<Server> => {
  const server = new Server(MCP_SERVER_INFO, {
    capabilities: { tools: {} },
    cacheHints: {
      'server/discover': MCP_STATELESS_CACHE_HINT,
      'tools/list': MCP_STATELESS_CACHE_HINT,
    },
    // Only discovery returns instructions, and building them reads the
    // workspace's whole object, skill and action catalog.
    ...(method === DISCOVER_METHOD && {
      instructions:
        await mcpProtocolService.buildCallerInstructions(authContext),
    }),
  });

  server.setRequestHandler('tools/list', async ({ method }, context) =>
    unwrapJsonRpcResponse<ListToolsResult>(
      await mcpProtocolService.handleMCPCoreQuery(
        { jsonrpc: '2.0', id: context.mcpReq.id, method },
        authContext,
      ),
    ),
  );

  server.setRequestHandler(
    'tools/call',
    async ({ method, params }, context) => {
      const progressToken = getProgressToken(params);

      if (isDefined(progressToken)) {
        await context.mcpReq.notify({
          method: MCP_PROGRESS_NOTIFICATION_METHOD,
          params: { progressToken, progress: 0, total: 1 },
        });
      }

      return unwrapJsonRpcResponse<CallToolResult>(
        await mcpProtocolService.handleMCPCoreQuery(
          {
            jsonrpc: '2.0',
            id: context.mcpReq.id,
            method,
            params: { ...params, arguments: params.arguments },
          },
          authContext,
        ),
      );
    },
  );

  return server;
};

export const isStatelessMcpRequest = async (
  request: Request,
): Promise<boolean> => {
  const webRequest = await toWebRequest(request, request.body);

  return !(await isLegacyRequest(webRequest, request.body));
};

export const handleStatelessMcpRequest = async ({
  request,
  response,
  onError,
  ...context
}: StatelessMcpContext & {
  request: Request;
  response: Response;
  onError: (error: Error) => void;
}): Promise<void> => {
  const handler = createMcpHandler(
    () => buildServer(request.body?.method, context),
    {
      legacy: 'reject',
      onerror: onError,
      // No list ever changes at runtime, so a subscription would only hold an
      // idle connection open.
      maxSubscriptions: 0,
    },
  );

  // Tells nginx-style proxies not to hold back streamed progress.
  response.setHeader('X-Accel-Buffering', 'no');

  await toNodeHandler(handler, { onerror: onError })(
    request,
    response,
    request.body,
  );
};
