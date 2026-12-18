import { executeWorkspaceBootstrap } from 'src/engine/workspace-manager/domain/workspace-bootstrap.domain';
import { type WorkspaceBootstrapPort } from 'src/engine/workspace-manager/domain/workspace-manager.port';

describe('workspace-manager pure domain core', () => {
  it('orchestrates schema creation, metadata sync, admin assignment, and member role creation in order', async () => {
    const calls: string[] = [];

    const port: WorkspaceBootstrapPort<{ id: string }> = {
      createWorkspaceSchema: async (workspaceId) => {
        calls.push(`createSchema:${workspaceId}`);

        return `workspace_${workspaceId}`;
      },
      updateWorkspaceDatabaseSchema: async (workspaceId, schemaName) => {
        calls.push(`updateSchema:${workspaceId}:${schemaName}`);
      },
      createStandardApplication: async (workspaceId) => {
        calls.push(`createApp:${workspaceId}`);
      },
      synchronizeStandardApplication: async (workspaceId) => {
        calls.push(`syncApp:${workspaceId}`);
      },
      initializeAgentHistory: async (workspaceId) => {
        calls.push(`initAgentHistory:${workspaceId}`);
      },
      findCustomApplication: async () => {
        calls.push('findCustomApp');

        return { id: 'custom-app-1' };
      },
      findAdminRole: async () => {
        calls.push('findAdminRole');

        return { id: 'role-admin' };
      },
      findUserWorkspaceIdOrFail: async (workspaceId, userId) => {
        calls.push(`findUserWorkspace:${workspaceId}:${userId}`);

        return 'uw-1';
      },
      assignRoleToUserWorkspace: async (workspaceId, uwId, roleId) => {
        calls.push(`assignRole:${workspaceId}:${uwId}:${roleId}`);
      },
      findMemberRole: async () => {
        calls.push('findMemberRole');

        return null;
      },
      createMemberRole: async (workspaceId, app) => {
        calls.push(`createMemberRole:${workspaceId}:${app.id}`);

        return { id: 'role-member-new' };
      },
      updateWorkspaceDefaultRole: async (workspaceId, roleId) => {
        calls.push(`updateDefaultRole:${workspaceId}:${roleId}`);
      },
    };

    const result = await executeWorkspaceBootstrap(
      { workspaceId: 'ws-1', userId: 'user-1' },
      port,
    );

    expect(result).toEqual({
      schemaName: 'workspace_ws-1',
      defaultRoleId: 'role-member-new',
    });

    expect(calls).toEqual([
      'createSchema:ws-1',
      'updateSchema:ws-1:workspace_ws-1',
      'createApp:ws-1',
      'syncApp:ws-1',
      'initAgentHistory:ws-1',
      'findCustomApp',
      'findAdminRole',
      'findUserWorkspace:ws-1:user-1',
      'assignRole:ws-1:uw-1:role-admin',
      'findMemberRole',
      'createMemberRole:ws-1:custom-app-1',
      'updateDefaultRole:ws-1:role-member-new',
    ]);
  });

  it('reuses existing member role without recreating it when present', async () => {
    const createMemberRole = jest.fn();
    const updateWorkspaceDefaultRole = jest.fn();

    const port: WorkspaceBootstrapPort<{ id: string }> = {
      createWorkspaceSchema: async () => 'workspace_ws-2',
      updateWorkspaceDatabaseSchema: async () => undefined,
      createStandardApplication: async () => undefined,
      synchronizeStandardApplication: async () => undefined,
      initializeAgentHistory: async () => undefined,
      findCustomApplication: async () => ({ id: 'custom-app-2' }),
      findAdminRole: async () => null,
      findUserWorkspaceIdOrFail: async () => 'uw-2',
      assignRoleToUserWorkspace: async () => undefined,
      findMemberRole: async () => ({ id: 'role-member-existing' }),
      createMemberRole,
      updateWorkspaceDefaultRole,
    };

    const result = await executeWorkspaceBootstrap(
      { workspaceId: 'ws-2', userId: 'user-2' },
      port,
    );

    expect(result.defaultRoleId).toBe('role-member-existing');
    expect(createMemberRole).not.toHaveBeenCalled();
    expect(updateWorkspaceDefaultRole).toHaveBeenCalledWith(
      'ws-2',
      'role-member-existing',
    );
  });
});
