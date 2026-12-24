import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';

const MCP_URL = new URL(`http://localhost:${APP_PORT}/mcp`);

const connectClient = async (mode: 'auto' | 'legacy') => {
  const client = new Client(
    { name: 'integration-test', version: '1.0.0' },
    { versionNegotiation: { mode } },
  );

  await client.connect(
    new StreamableHTTPClientTransport(MCP_URL, {
      requestInit: {
        headers: { Authorization: `Bearer ${API_KEY_ACCESS_TOKEN}` },
      },
    }),
  );

  return client;
};

const callTool = async (
  client: Client,
  name: string,
  toolArguments: Record<string, unknown>,
) => {
  const result = await client.callTool({ name, arguments: toolArguments });
  const [content] = result.content;

  if (content.type !== 'text') {
    throw new Error(`Expected text content, received ${content.type}`);
  }

  return { isError: result.isError, payload: JSON.parse(content.text) };
};

describe('MCP 2026-07-28 (integration)', () => {
  let client: Client;

  beforeAll(async () => {
    client = await connectClient('auto');
  });

  afterAll(async () => {
    await client.close();
  });

  it('should negotiate the stateless revision with a client that supports it', () => {
    expect(client.getNegotiatedProtocolVersion()).toBe('2026-07-28');
    expect(client.getInstructions()).toContain('execute_read_tool');
  });

  it('should keep serving clients that open with initialize', async () => {
    const legacyClient = await connectClient('legacy');
    const { tools } = await legacyClient.listTools();

    expect(legacyClient.getNegotiatedProtocolVersion()).toBe('2025-06-18');
    expect(tools.map(({ name }) => name)).toContain('execute_tool');

    await legacyClient.close();
  });

  it('should mark every tool except execute_tool as read-only', async () => {
    const { tools } = await client.listTools();

    expect(
      tools
        .filter(({ annotations }) => annotations?.readOnlyHint !== true)
        .map(({ name }) => name),
    ).toEqual(['execute_tool']);
  });

  it('should read records through execute_read_tool', async () => {
    const { isError, payload } = await callTool(client, 'execute_read_tool', {
      toolName: 'find_many_companies',
      arguments: { select: ['name'], limit: 1 },
    });

    expect(isError).toBe(false);
    expect(payload.success).toBe(true);
    expect(payload).not.toHaveProperty('recordReferences');
  });

  it('should refuse a write through execute_read_tool without running it', async () => {
    const name = `Refused ${Date.now()}`;
    const refused = await callTool(client, 'execute_read_tool', {
      toolName: 'create_one_company',
      arguments: { name },
    });
    const { payload } = await callTool(client, 'execute_read_tool', {
      toolName: 'find_many_companies',
      arguments: { select: ['name'], name: { eq: name } },
    });

    expect(refused.isError).toBe(true);
    expect(refused.payload.error).toContain('use execute_tool');
    expect(Number(payload.result.count)).toBe(0);
  });
});
