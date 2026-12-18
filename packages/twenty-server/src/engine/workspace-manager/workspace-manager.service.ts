import { AgentHistoryLifecycleService } from 'src/engine/metadata-modules/ai/ai-history/services/agent-history-lifecycle.service';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { type Repository } from 'typeorm';

import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { FlatApplication } from 'src/engine/core-modules/application/types/flat-application.type';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { MEMBER_ROLE_LABEL } from 'src/engine/metadata-modules/permissions/constants/member-role-label.constants';
import { RoleEntity } from 'src/engine/metadata-modules/role/role.entity';
import { RoleService } from 'src/engine/metadata-modules/role/role.service';
import { UserRoleService } from 'src/engine/metadata-modules/user-role/user-role.service';
import { InjectWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/inject-workspace-scoped-repository.decorator';
import { WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { WorkspaceSchemaService } from 'src/engine/workspace-datasource/workspace-schema.service';
import { executeWorkspaceBootstrap } from 'src/engine/workspace-manager/domain/workspace-bootstrap.domain';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';
import { TwentyStandardApplicationService } from 'src/engine/workspace-manager/twenty-standard-application/services/twenty-standard-application.service';

@Injectable()
export class WorkspaceManagerService {
  private readonly logger = new Logger(WorkspaceManagerService.name);

  constructor(
    private readonly workspaceSchemaService: WorkspaceSchemaService,
    @InjectRepository(UserWorkspaceEntity)
    private readonly userWorkspaceRepository: Repository<UserWorkspaceEntity>,
    private readonly roleService: RoleService,
    private readonly userRoleService: UserRoleService,
    private readonly twentyStandardApplicationService: TwentyStandardApplicationService,
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepository: Repository<WorkspaceEntity>,
    @InjectWorkspaceScopedRepository(RoleEntity)
    private readonly roleRepository: WorkspaceScopedRepository<RoleEntity>,
    private readonly applicationService: ApplicationService,
    private readonly agentHistoryLifecycleService: AgentHistoryLifecycleService,
  ) {}

  public async init({
    workspace,
    userId,
  }: {
    workspace: WorkspaceEntity;
    userId: string;
  }): Promise<void> {
    await executeWorkspaceBootstrap<FlatApplication>(
      {
        workspaceId: workspace.id,
        userId,
      },
      {
        createWorkspaceSchema: (workspaceId) =>
          this.workspaceSchemaService.createWorkspaceDBSchema(workspaceId),
        updateWorkspaceDatabaseSchema: async (workspaceId, schemaName) => {
          await this.workspaceRepository.update(workspaceId, {
            databaseSchema: schemaName,
          });
        },
        createStandardApplication: async (workspaceId) => {
          await this.applicationService.createTwentyStandardApplication({
            workspaceId,
          });
        },
        synchronizeStandardApplication: (workspaceId) =>
          this.twentyStandardApplicationService.synchronizeTwentyStandardApplicationOrThrow(
            { workspaceId },
          ),
        initializeAgentHistory: (workspaceId) =>
          this.agentHistoryLifecycleService.initializeWorkspace(workspaceId),
        findCustomApplication: async (workspaceId) => {
          const { workspaceCustomFlatApplication } =
            await this.applicationService.findWorkspaceTwentyStandardAndCustomApplicationOrThrow(
              { workspaceId },
            );

          return workspaceCustomFlatApplication;
        },
        findAdminRole: (workspaceId) =>
          this.roleRepository.findOne(workspaceId, {
            where: {
              universalIdentifier: STANDARD_ROLE.admin.universalIdentifier,
            },
          }),
        findUserWorkspaceIdOrFail: async (workspaceId, targetUserId) => {
          const userWorkspace =
            await this.userWorkspaceRepository.findOneOrFail({
              where: { workspaceId, userId: targetUserId },
            });

          return userWorkspace.id;
        },
        assignRoleToUserWorkspace: (workspaceId, userWorkspaceId, roleId) =>
          this.userRoleService.assignRoleToManyUserWorkspace({
            workspaceId,
            userWorkspaceIds: [userWorkspaceId],
            roleId,
          }),
        findMemberRole: (workspaceId) =>
          this.roleRepository.findOne(workspaceId, {
            where: { label: MEMBER_ROLE_LABEL },
          }),
        createMemberRole: (workspaceId, ownerFlatApplication) =>
          this.roleService.createMemberRole({
            workspaceId,
            ownerFlatApplication,
          }),
        updateWorkspaceDefaultRole: async (workspaceId, defaultRoleId) => {
          await this.workspaceRepository.update(workspaceId, {
            defaultRoleId,
          });
        },
        onSchemaCreated: (durationMs) => {
          this.logger.log(`Schema creation took ${durationMs}ms`);
        },
        onMetadataCreated: (durationMs) => {
          this.logger.log(`Metadata creation took ${durationMs}ms`);
        },
      },
    );
  }
}
