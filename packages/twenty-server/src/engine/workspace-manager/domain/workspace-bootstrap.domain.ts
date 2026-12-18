import { isDefined } from 'twenty-shared/utils';

import {
  type WorkspaceBootstrapInput,
  type WorkspaceBootstrapPort,
} from 'src/engine/workspace-manager/domain/workspace-manager.port';

export const executeWorkspaceBootstrap = async <TApplication>(
  input: WorkspaceBootstrapInput,
  port: WorkspaceBootstrapPort<TApplication>,
  nowMs: () => number = () => performance.now(),
): Promise<{ schemaName: string; defaultRoleId: string }> => {
  const { workspaceId, userId } = input;

  const schemaCreationStart = nowMs();
  const schemaName = await port.createWorkspaceSchema(workspaceId);
  const schemaCreationEnd = nowMs();

  port.onSchemaCreated?.(schemaCreationEnd - schemaCreationStart);

  const metadataCreationStart = nowMs();

  await port.updateWorkspaceDatabaseSchema(workspaceId, schemaName);
  await port.createStandardApplication(workspaceId);
  await port.synchronizeStandardApplication(workspaceId);

  // A route can select workspace storage only after its tables exist.
  await port.initializeAgentHistory(workspaceId);

  const metadataCreationEnd = nowMs();

  port.onMetadataCreated?.(metadataCreationEnd - metadataCreationStart);

  const ownerApplication = await port.findCustomApplication(workspaceId);

  const adminRole = await port.findAdminRole(workspaceId);

  if (isDefined(adminRole)) {
    const userWorkspaceId = await port.findUserWorkspaceIdOrFail(
      workspaceId,
      userId,
    );

    await port.assignRoleToUserWorkspace(
      workspaceId,
      userWorkspaceId,
      adminRole.id,
    );
  }

  const existingMemberRole = await port.findMemberRole(workspaceId);
  const memberRole =
    existingMemberRole ??
    (await port.createMemberRole(workspaceId, ownerApplication));

  await port.updateWorkspaceDefaultRole(workspaceId, memberRole.id);

  return {
    schemaName,
    defaultRoleId: memberRole.id,
  };
};
