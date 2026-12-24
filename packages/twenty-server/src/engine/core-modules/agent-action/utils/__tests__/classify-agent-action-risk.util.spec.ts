import { classifyAgentActionRisk } from 'src/engine/core-modules/agent-action/utils/classify-agent-action-risk.util';
import {
  DATABASE_CRUD_OPERATIONS,
  type DatabaseCrudOperation,
} from 'src/engine/core-modules/tool-provider/constants/database-crud-operation.const';

const classifyOperation = (operation: DatabaseCrudOperation) =>
  classifyAgentActionRisk(
    { kind: 'database_crud', objectNameSingular: 'company', operation },
    {},
  );

const classifyStaticTool = (
  toolId: string,
  args: Record<string, unknown> = {},
) => classifyAgentActionRisk({ kind: 'static', toolId }, args);

describe('classifyAgentActionRisk', () => {
  it('should make every bulk overwrite and every delete wait for a person', () => {
    expect(
      Object.values(DATABASE_CRUD_OPERATIONS)
        .filter(
          (operation) => classifyOperation(operation) === 'APPROVAL_REQUIRED',
        )
        .sort(),
    ).toEqual(['delete_many', 'delete_one', 'update_many', 'upsert_many']);
  });

  it.each(['send_email', 'http_request', 'code_interpreter', 'delete_role'])(
    'should make %s wait for a person',
    (toolId) => {
      expect(classifyStaticTool(toolId)).toBe('APPROVAL_REQUIRED');
    },
  );

  it('should let reads through and only record reversible changes', () => {
    expect(classifyStaticTool('get_views')).toBe('READ_ONLY');
    expect(classifyStaticTool('draft_email')).toBe('RECORDED');
  });

  it('should make a tool nobody has classified wait for a person', () => {
    expect(classifyStaticTool('tool_added_next_year')).toBe(
      'APPROVAL_REQUIRED',
    );
    expect(
      classifyAgentActionRisk(
        { kind: 'logic_function', logicFunctionId: 'post-invoice-to-erp' },
        {},
      ),
    ).toBe('APPROVAL_REQUIRED');
  });

  it('should tell a workflow draft from one that goes live right away', () => {
    expect(classifyStaticTool('create_complete_workflow')).toBe('RECORDED');
    expect(
      classifyStaticTool('create_complete_workflow', { activate: true }),
    ).toBe('APPROVAL_REQUIRED');
  });
});
