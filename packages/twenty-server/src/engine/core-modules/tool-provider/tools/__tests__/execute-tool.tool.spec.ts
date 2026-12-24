import { type ToolRegistryService } from 'src/engine/core-modules/tool-provider/services/tool-registry.service';
import { createExecuteToolTool } from 'src/engine/core-modules/tool-provider/tools/execute-tool.tool';
import { type ToolContext } from 'src/engine/core-modules/tool-provider/types/tool-context.type';

describe('createExecuteToolTool', () => {
  const context = {} as ToolContext;

  const buildRegistry = () =>
    ({
      resolveAndExecute: jest
        .fn()
        .mockResolvedValue({ success: true, result: {} }),
    }) as unknown as ToolRegistryService;

  it('executes tools the predicate allows', async () => {
    const toolRegistry = buildRegistry();

    const executeTool = createExecuteToolTool(toolRegistry, context, {
      isToolAllowed: (toolName) => toolName === 'find_many_people',
    });

    const result = await executeTool.execute({
      toolName: 'find_many_people',
      arguments: {},
    });

    expect(toolRegistry.resolveAndExecute).toHaveBeenCalledTimes(1);
    expect(result.success).toBe(true);
  });

  it('refuses tools the predicate rejects without touching the registry', async () => {
    const toolRegistry = buildRegistry();

    const executeTool = createExecuteToolTool(toolRegistry, context, {
      isToolAllowed: (toolName) => toolName === 'find_many_people',
    });

    const result = await executeTool.execute({
      toolName: 'create_one_workflow',
      arguments: {},
    });

    expect(toolRegistry.resolveAndExecute).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
  });

  it('executes any tool when no predicate is provided', async () => {
    const toolRegistry = buildRegistry();

    const executeTool = createExecuteToolTool(toolRegistry, context);

    const result = await executeTool.execute({
      toolName: 'find_many_people',
      arguments: {},
    });

    expect(toolRegistry.resolveAndExecute).toHaveBeenCalledTimes(1);
    expect(result.success).toBe(true);
  });

  it('explains the expected shape when the call is malformed', async () => {
    const toolRegistry = buildRegistry();
    const executeTool = createExecuteToolTool(toolRegistry, context);

    const result = await executeTool.execute({} as never);

    expect(toolRegistry.resolveAndExecute).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    expect(result.error).toContain('"toolName"');
  });

  it('accepts arguments sent as a JSON string', async () => {
    const toolRegistry = buildRegistry();
    const executeTool = createExecuteToolTool(toolRegistry, context);

    await executeTool.execute({
      toolName: 'find_many_people',
      arguments: '{"select":["name"]}',
    } as never);

    expect(toolRegistry.resolveAndExecute).toHaveBeenCalledWith(
      'find_many_people',
      { select: ['name'] },
      context,
      expect.anything(),
    );
  });

  it('points a failed call at the schema of the tool it used', async () => {
    const toolRegistry = {
      resolveAndExecute: jest.fn().mockResolvedValue({
        success: false,
        message: 'Failed to find opportunity records',
        error: 'invalid input value "WON"',
      }),
    } as unknown as ToolRegistryService;

    const result = await createExecuteToolTool(toolRegistry, context).execute({
      toolName: 'find_many_opportunities',
      arguments: {},
    });

    expect(result.error).toContain('invalid input value "WON"');
    expect(result.error).toContain(
      'learn_tools with ["find_many_opportunities"]',
    );
  });

  it('drops record references only when asked to', async () => {
    const recordReferences = [
      { objectNameSingular: 'person', recordId: '1', displayName: 'Ada' },
    ];
    const toolRegistry = {
      resolveAndExecute: jest
        .fn()
        .mockResolvedValue({ success: true, message: '', recordReferences }),
    } as unknown as ToolRegistryService;
    const call = { toolName: 'find_many_people', arguments: {} };

    expect(
      await createExecuteToolTool(toolRegistry, context).execute(call),
    ).toHaveProperty('recordReferences', recordReferences);
    expect(
      await createExecuteToolTool(toolRegistry, context, {
        omitRecordReferences: true,
      }).execute(call),
    ).not.toHaveProperty('recordReferences');
  });
});
