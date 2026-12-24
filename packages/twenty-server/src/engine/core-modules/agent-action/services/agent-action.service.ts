import { Injectable } from '@nestjs/common';

import { type AgentActionStatus } from 'twenty-shared/ai';
import { PermissionFlagType } from 'twenty-shared/constants';
import { isDefined } from 'twenty-shared/utils';
import { type FindOptionsWhere, IsNull, MoreThan } from 'typeorm';

import { type AgentActionDTO } from 'src/engine/core-modules/agent-action/dtos/agent-action.dto';
import { AgentActionEntity } from 'src/engine/core-modules/agent-action/entities/agent-action.entity';
import {
  AgentActionException,
  AgentActionExceptionCode,
} from 'src/engine/core-modules/agent-action/exceptions/agent-action.exception';
import { getCurrentAgentActionStatus } from 'src/engine/core-modules/agent-action/utils/get-current-agent-action-status.util';
import { PermissionsService } from 'src/engine/metadata-modules/permissions/permissions.service';
import { InjectWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/inject-workspace-scoped-repository.decorator';
import { WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';

const MAX_AFFECTED_RECORD_NAMES = 5;

type AgentActionCaller = { workspaceId: string; userWorkspaceId: string };

@Injectable()
export class AgentActionService {
  constructor(
    @InjectWorkspaceScopedRepository(AgentActionEntity)
    private readonly agentActionRepository: WorkspaceScopedRepository<AgentActionEntity>,
    private readonly permissionsService: PermissionsService,
  ) {}

  async findVisible(
    caller: AgentActionCaller,
    limit: number,
  ): Promise<AgentActionDTO[]> {
    const agentActions = await this.agentActionRepository.find(
      caller.workspaceId,
      {
        where: await this.buildVisibleCriteria(caller),
        order: { createdAt: 'DESC', id: 'DESC' },
        take: limit,
      },
    );

    return agentActions.map(toAgentActionDto);
  }

  async findOneVisible(
    caller: AgentActionCaller,
    id: string,
  ): Promise<AgentActionDTO | null> {
    const agentAction = await this.findVisibleEntity(caller, id);

    return isDefined(agentAction) ? toAgentActionDto(agentAction) : null;
  }

  async decide(
    caller: AgentActionCaller,
    { id, isApproved }: { id: string; isApproved: boolean },
  ): Promise<AgentActionDTO> {
    const agentAction = await this.findVisibleEntity(caller, id);

    if (!isDefined(agentAction)) {
      throw new AgentActionException(
        'Agent action not found',
        AgentActionExceptionCode.AGENT_ACTION_NOT_FOUND,
      );
    }

    const status: AgentActionStatus = isApproved ? 'APPROVED' : 'REJECTED';
    const decision = {
      status,
      decidedAt: new Date(),
      decidedByUserWorkspaceId: caller.userWorkspaceId,
    };

    const { affected } = await this.agentActionRepository.update(
      caller.workspaceId,
      { id, status: 'AWAITING_APPROVAL', expiresAt: MoreThan(new Date()) },
      decision,
    );

    if (affected !== 1) {
      throw new AgentActionException(
        'Agent action is not awaiting approval',
        AgentActionExceptionCode.AGENT_ACTION_NOT_AWAITING_APPROVAL,
      );
    }

    return toAgentActionDto({ ...agentAction, ...decision });
  }

  private async findVisibleEntity(
    caller: AgentActionCaller,
    id: string,
  ): Promise<AgentActionEntity | null> {
    const criteria = await this.buildVisibleCriteria(caller);

    return this.agentActionRepository.findOne(caller.workspaceId, {
      where: criteria.map((criterion) => ({ ...criterion, id })),
    });
  }

  // An agent acting for a user answers to that user. One running on an API key
  // or an application has no user, so it answers to whoever manages keys.
  private async buildVisibleCriteria({
    workspaceId,
    userWorkspaceId,
  }: AgentActionCaller): Promise<FindOptionsWhere<AgentActionEntity>[]> {
    const canManageApiKeys =
      await this.permissionsService.userHasWorkspaceSettingPermission({
        workspaceId,
        userWorkspaceId,
        setting: PermissionFlagType.API_KEYS_AND_WEBHOOKS,
        applicationId: undefined,
      });

    return [
      { userWorkspaceId },
      ...(canManageApiKeys ? [{ userWorkspaceId: IsNull() }] : []),
    ];
  }
}

const toAgentActionDto = (agentAction: AgentActionEntity): AgentActionDTO => {
  const status = getCurrentAgentActionStatus(agentAction);

  return {
    id: agentAction.id,
    toolName: agentAction.toolName,
    toolLabel: agentAction.toolLabel,
    arguments: agentAction.arguments,
    affectedRecordCount: agentAction.affectedRecords?.count ?? null,
    affectedRecordNames: (agentAction.affectedRecords?.records ?? [])
      .slice(0, MAX_AFFECTED_RECORD_NAMES)
      .map(({ displayName }) => displayName),
    status,
    outcome: agentAction.output?.error ?? agentAction.output?.message ?? null,
    canDecide: status === 'AWAITING_APPROVAL',
    createdAt: agentAction.createdAt,
    decidedAt: agentAction.decidedAt,
    expiresAt: agentAction.expiresAt,
  };
};
