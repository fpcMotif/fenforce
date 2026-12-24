import { UseFilters, UseGuards, UsePipes } from '@nestjs/common';
import { Args, Int, Mutation, Query } from '@nestjs/graphql';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { AgentActionDTO } from 'src/engine/core-modules/agent-action/dtos/agent-action.dto';
import { AgentActionGraphqlApiExceptionFilter } from 'src/engine/core-modules/agent-action/filters/agent-action-graphql-api-exception.filter';
import { BrowserSessionGuard } from 'src/engine/core-modules/agent-action/guards/browser-session.guard';
import { AgentActionService } from 'src/engine/core-modules/agent-action/services/agent-action.service';
import { AuthGraphqlApiExceptionFilter } from 'src/engine/core-modules/auth/filters/auth-graphql-api-exception.filter';
import { PreventNestToAutoLogGraphqlErrorsFilter } from 'src/engine/core-modules/graphql/filters/prevent-nest-to-auto-log-graphql-errors.filter';
import { ResolverValidationPipe } from 'src/engine/core-modules/graphql/pipes/resolver-validation.pipe';
import { type WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { AuthUserWorkspaceId } from 'src/engine/decorators/auth/auth-user-workspace-id.decorator';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { NoImpersonationGuard } from 'src/engine/guards/no-impersonation.guard';
import { NoPermissionGuard } from 'src/engine/guards/no-permission.guard';
import { UserAuthGuard } from 'src/engine/guards/user-auth.guard';
import { WorkspaceAuthGuard } from 'src/engine/guards/workspace-auth.guard';

const DEFAULT_AGENT_ACTIONS_LIMIT = 50;
const MAX_AGENT_ACTIONS_LIMIT = 200;

@MetadataResolver(() => AgentActionDTO)
@UseFilters(
  AgentActionGraphqlApiExceptionFilter,
  PreventNestToAutoLogGraphqlErrorsFilter,
  AuthGraphqlApiExceptionFilter,
)
@UsePipes(ResolverValidationPipe)
@UseGuards(
  WorkspaceAuthGuard,
  UserAuthGuard,
  BrowserSessionGuard,
  NoPermissionGuard,
)
export class AgentActionResolver {
  constructor(private readonly agentActionService: AgentActionService) {}

  @Query(() => [AgentActionDTO])
  async agentActions(
    @Args('limit', {
      type: () => Int,
      defaultValue: DEFAULT_AGENT_ACTIONS_LIMIT,
    })
    limit: number,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
  ): Promise<AgentActionDTO[]> {
    return this.agentActionService.findVisible(
      { workspaceId, userWorkspaceId },
      Math.min(Math.max(limit, 1), MAX_AGENT_ACTIONS_LIMIT),
    );
  }

  @Query(() => AgentActionDTO, { nullable: true })
  async agentAction(
    @Args('id', { type: () => UUIDScalarType }) id: string,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
  ): Promise<AgentActionDTO | null> {
    return this.agentActionService.findOneVisible(
      { workspaceId, userWorkspaceId },
      id,
    );
  }

  @Mutation(() => AgentActionDTO)
  @UseGuards(NoImpersonationGuard)
  async decideAgentAction(
    @Args('id', { type: () => UUIDScalarType }) id: string,
    @Args('isApproved', { type: () => Boolean }) isApproved: boolean,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
  ): Promise<AgentActionDTO> {
    return this.agentActionService.decide(
      { workspaceId, userWorkspaceId },
      { id, isApproved },
    );
  }
}
