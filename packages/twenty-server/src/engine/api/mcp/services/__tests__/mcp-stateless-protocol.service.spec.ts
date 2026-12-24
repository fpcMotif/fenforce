import { createServer, type Server as HttpServer } from 'http';
import { type AddressInfo } from 'net';

import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import express, { type Request, type Response } from 'express';

import { type McpInstructionBuilderService } from 'src/engine/api/mcp/services/mcp-instruction-builder.service';
import { type McpProtocolService } from 'src/engine/api/mcp/services/mcp-protocol.service';
import { McpStatelessProtocolService } from 'src/engine/api/mcp/services/mcp-stateless-protocol.service';
import { type McpAuthContext } from 'src/engine/api/mcp/types/mcp-auth-context.type';

// The real services load the whole tool stack; only their contract matters here.
jest.mock('src/engine/api/mcp/services/mcp-protocol.service', () => ({
  McpProtocolService: class {},
}));
jest.mock(
  'src/engine/api/mcp/services/mcp-instruction-builder.service',
  () => ({ McpInstructionBuilderService: class {} }),
);

const PROTOCOL_VERSION = '2026-07-28';

const buildStatelessMeta = (protocolVersion = PROTOCOL_VERSION) => ({
  'io.modelcontextprotocol/protocolVersion': protocolVersion,
  'io.modelcontextprotocol/clientInfo': { name: 'spec', version: '1.0.0' },
  'io.modelcontextprotocol/clientCapabilities': {},
});

describe('McpStatelessProtocolService', () => {
  const authContext = {
    workspace: { id: 'workspace-1' },
    userWorkspaceId: 'user-workspace-1',
    apiKey: undefined,
  } as unknown as McpAuthContext;

  const handleMCPCoreQuery = jest.fn();
  const resolveCallerRoles = jest.fn();
  const buildInstructions = jest.fn();

  let httpServer: HttpServer;
  let endpoint: string;

  beforeAll(async () => {
    jest.useRealTimers();

    const service = new McpStatelessProtocolService(
      {
        handleMCPCoreQuery,
        resolveCallerRoles,
      } as unknown as McpProtocolService,
      { buildInstructions } as unknown as McpInstructionBuilderService,
    );

    const app = express();

    app.use(express.json());
    app.post('/mcp', (request: Request, response: Response, next) => {
      const serve = async () => {
        if (await service.isStatelessRequest(request)) {
          await service.handleRequest(request, response, authContext);

          return;
        }

        response.json({ servedBy: 'handshake' });
      };

      serve().catch(next);
    });

    httpServer = createServer(app);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    endpoint = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}/mcp`;
  });

  afterAll(async () => {
    await new Promise((resolve) => httpServer.close(resolve));
  });

  beforeEach(() => {
    resolveCallerRoles.mockResolvedValue({
      roleId: 'role-1',
      rolePermissionConfig: { unionOf: ['role-1'] },
    });
    buildInstructions.mockResolvedValue('Use learn_tools first.');
    handleMCPCoreQuery.mockImplementation(async ({ id, method }) => ({
      id,
      jsonrpc: '2.0',
      result:
        method === 'tools/list'
          ? {
              tools: [{ name: 'learn_tools', inputSchema: { type: 'object' } }],
            }
          : { content: [{ type: 'text', text: 'done' }], isError: false },
    }));
  });

  const post = (body: object, headers: Record<string, string> = {}) =>
    fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': PROTOCOL_VERSION,
        ...headers,
      },
      body: JSON.stringify(body),
    });

  const connectClient = async () => {
    const client = new Client(
      { name: 'spec', version: '1.0.0' },
      { versionNegotiation: { mode: { pin: PROTOCOL_VERSION } } },
    );

    await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)));

    return client;
  };

  it('should serve the official client without a handshake', async () => {
    const client = await connectClient();

    expect(client.getNegotiatedProtocolVersion()).toBe(PROTOCOL_VERSION);
    expect(client.getInstructions()).toBe('Use learn_tools first.');

    const { tools } = await client.listTools();

    expect(tools.map(({ name }) => name)).toEqual(['learn_tools']);

    const result = await client.callTool({
      name: 'learn_tools',
      arguments: { toolNames: ['find_many_companies'] },
    });

    expect(result.content).toEqual([{ type: 'text', text: 'done' }]);
    expect(handleMCPCoreQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'tools/call',
        params: expect.objectContaining({
          name: 'learn_tools',
          arguments: { toolNames: ['find_many_companies'] },
        }),
      }),
      authContext,
    );

    await client.close();
  });

  it('should report progress to a client that asks for it', async () => {
    const client = await connectClient();
    const onprogress = jest.fn();

    await client.callTool({ name: 'learn_tools' }, { onprogress });

    expect(onprogress).toHaveBeenCalledWith(
      expect.objectContaining({ progress: 0, total: 1 }),
    );

    await client.close();
  });

  it('should keep role-dependent tool lists out of shared caches', async () => {
    const response = await post(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: { _meta: buildStatelessMeta() },
      },
      { 'mcp-method': 'tools/list' },
    );
    const { result } = await response.json();

    expect(result).toMatchObject({
      resultType: 'complete',
      cacheScope: 'private',
      ttlMs: 300_000,
    });
    expect(buildInstructions).not.toHaveBeenCalled();
  });

  it('should reject a call whose header names a different tool than its body', async () => {
    const response = await post(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'execute_tool',
          arguments: {},
          _meta: buildStatelessMeta(),
        },
      },
      { 'mcp-method': 'tools/call', 'mcp-name': 'learn_tools' },
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe(-32020);
    expect(handleMCPCoreQuery).not.toHaveBeenCalled();
  });

  it('should name the supported version when asked for an unknown one', async () => {
    const response = await post(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: { _meta: buildStatelessMeta('2099-01-01') },
      },
      { 'mcp-method': 'tools/list', 'mcp-protocol-version': '2099-01-01' },
    );
    const { error } = await response.json();

    expect(response.status).toBe(400);
    expect(error.code).toBe(-32022);
    expect(error.data.supported).toContain(PROTOCOL_VERSION);
  });

  it('should pass tool errors through with their JSON-RPC code', async () => {
    handleMCPCoreQuery.mockResolvedValue({
      id: 1,
      jsonrpc: '2.0',
      error: { code: -32602, message: 'Unknown tool: nope' },
    });

    const client = await connectClient();

    await expect(client.callTool({ name: 'nope' })).rejects.toMatchObject({
      code: -32602,
      message: expect.stringContaining('Unknown tool: nope'),
    });

    await client.close();
  });

  it('should leave handshake-era requests to the existing protocol', async () => {
    const response = await post(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
      { 'mcp-protocol-version': '2025-06-18' },
    );

    expect(await response.json()).toEqual({ servedBy: 'handshake' });
  });
});
