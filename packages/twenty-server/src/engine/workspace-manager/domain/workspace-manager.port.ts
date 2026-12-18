export type WorkspaceRoleReference = {
  id: string;
};

export type WorkspaceBootstrapInput = {
  workspaceId: string;
  userId: string;
};

export type WorkspaceBootstrapPort<TApplication = unknown> = {
  createWorkspaceSchema(workspaceId: string): Promise<string>;
  updateWorkspaceDatabaseSchema(
    workspaceId: string,
    schemaName: string,
  ): Promise<void>;
  createStandardApplication(workspaceId: string): Promise<void>;
  synchronizeStandardApplication(workspaceId: string): Promise<void>;
  initializeAgentHistory(workspaceId: string): Promise<void>;
  findCustomApplication(workspaceId: string): Promise<TApplication>;
  findAdminRole(workspaceId: string): Promise<WorkspaceRoleReference | null>;
  findUserWorkspaceIdOrFail(
    workspaceId: string,
    userId: string,
  ): Promise<string>;
  assignRoleToUserWorkspace(
    workspaceId: string,
    userWorkspaceId: string,
    roleId: string,
  ): Promise<void>;
  findMemberRole(workspaceId: string): Promise<WorkspaceRoleReference | null>;
  createMemberRole(
    workspaceId: string,
    ownerApplication: TApplication,
  ): Promise<WorkspaceRoleReference>;
  updateWorkspaceDefaultRole(
    workspaceId: string,
    defaultRoleId: string,
  ): Promise<void>;
  onSchemaCreated?(durationMs: number): void;
  onMetadataCreated?(durationMs: number): void;
};
