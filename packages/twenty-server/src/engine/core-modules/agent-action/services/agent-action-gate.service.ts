import { Injectable, Logger } from '@nestjs/common';

import { FeatureFlagKey } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { LessThanOrEqual, MoreThan, QueryFailedError } from 'typeorm';
import { type QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

import { AGENT_ACTION_APPROVAL_TTL_MS } from 'src/engine/core-modules/agent-action/constants/agent-action-approval-ttl-ms.constant';
import { MAX_AWAITING_AGENT_ACTIONS_PER_PRINCIPAL } from 'src/engine/core-modules/agent-action/constants/max-awaiting-agent-actions-per-principal.constant';
import { AgentActionEntity } from 'src/engine/core-modules/agent-action/entities/agent-action.entity';
import { type AffectedRecords } from 'src/engine/core-modules/agent-action/types/affected-records.type';
import { type AgentActionExecutionOptions } from 'src/engine/core-modules/agent-action/types/agent-action-execution-options.type';
import { type AgentActionPrincipal } from 'src/engine/core-modules/agent-action/types/agent-action-principal.type';
import { buildAgentActionStatusOutput } from 'src/engine/core-modules/agent-action/utils/build-agent-action-status-output.util';
import { classifyAgentActionRisk } from 'src/engine/core-modules/agent-action/utils/classify-agent-action-risk.util';
import { computeAgentActionDigest } from 'src/engine/core-modules/agent-action/utils/compute-agent-action-digest.util';
import { getAgentActionPrincipal } from 'src/engine/core-modules/agent-action/utils/get-agent-action-principal.util';
import { hasSameAffectedRecords } from 'src/engine/core-modules/agent-action/utils/has-same-affected-records.util';
import { toRecordedToolOutput } from 'src/engine/core-modules/agent-action/utils/to-recorded-tool-output.util';
import { FeatureFlagService } from 'src/engine/core-modules/feature-flag/services/feature-flag.service';
import { type ToolProviderContext } from 'src/engine/core-modules/tool-provider/interfaces/tool-provider-context.type';
import { type ToolIndexEntry } from 'src/engine/core-modules/tool-provider/types/tool-index-entry.type';
import { type ToolOutput } from 'src/engine/core-modules/tool/types/tool-output.type';
import { InjectWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/inject-workspace-scoped-repository.decorator';
import { WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';

const POSTGRES_UNIQUE_VIOLATION_CODE = '23505';

type AgentActionCall = {
  descriptor: ToolIndexEntry;
  args: Record<string, unknown>;
  context: ToolProviderContext;
  options?: AgentActionExecutionOptions;
  findAffectedRecords: () => Promise<AffectedRecords | null>;
  execute: () => Promise<ToolOutput>;
};

@Injectable()
export class AgentActionGateService {
  private readonly logger = new Logger(AgentActionGateService.name);

  constructor(
    @InjectWorkspaceScopedRepository(AgentActionEntity)
    private readonly agentActionRepository: WorkspaceScopedRepository<AgentActionEntity>,
    private readonly featureFlagService: FeatureFlagService,
  ) {}

  async run(call: AgentActionCall): Promise<ToolOutput> {
    const { descriptor, args, context, options, execute } = call;
    const { workspaceId } = context;

    const isEnabled = await this.featureFlagService.isFeatureEnabled(
      FeatureFlagKey.IS_AGENT_ACTION_APPROVAL_ENABLED,
      workspaceId,
    );

    if (!isEnabled) {
      return execute();
    }

    const risk = classifyAgentActionRisk(descriptor.executionRef, args);

    if (risk === 'READ_ONLY') {
      return execute();
    }

    const principal = getAgentActionPrincipal(context);
    const argumentsDigest = computeAgentActionDigest(descriptor.name, args);

    if (isDefined(options?.approvedAgentActionId)) {
      return this.runApproved({
        call,
        agentActionId: options.approvedAgentActionId,
        principal,
        argumentsDigest,
      });
    }

    if (isDefined(options?.idempotencyKey)) {
      const previousOutput = await this.findOutcomeForIdempotencyKey({
        workspaceId,
        principal,
        idempotencyKey: options.idempotencyKey,
        argumentsDigest,
      });

      if (isDefined(previousOutput)) {
        return previousOutput;
      }
    }

    const requiresApproval =
      risk === 'APPROVAL_REQUIRED' &&
      context.agentActionPolicy !== 'PREAUTHORIZED';

    if (requiresApproval) {
      return this.requestApproval({ call, principal, argumentsDigest });
    }

    // Written before the tool runs, so a change that cannot be recorded does
    // not happen.
    const inserted = await this.insertOrGetConflictingOutput({
      workspaceId,
      principal,
      idempotencyKey: options?.idempotencyKey,
      argumentsDigest,
      agentAction: {
        ...principal,
        ...this.buildCallColumns(call, argumentsDigest),
        status: 'EXECUTING',
      },
    });

    if ('output' in inserted) {
      return inserted.output;
    }

    return this.executeAndRecord(workspaceId, inserted.agentAction.id, execute);
  }

  async findForPrincipal({
    agentActionId,
    context,
  }: {
    agentActionId: string;
    context: ToolProviderContext;
  }): Promise<AgentActionEntity | null> {
    const { principalKey } = getAgentActionPrincipal(context);

    return this.agentActionRepository.findOneBy(context.workspaceId, {
      id: agentActionId,
      principalKey,
    });
  }

  private async runApproved({
    call,
    agentActionId,
    principal: { principalKey },
    argumentsDigest,
  }: {
    call: AgentActionCall;
    agentActionId: string;
    principal: AgentActionPrincipal;
    argumentsDigest: string;
  }): Promise<ToolOutput> {
    const { workspaceId } = call.context;
    const criteria = { id: agentActionId, principalKey, argumentsDigest };

    const agentAction = await this.agentActionRepository.findOneBy(
      workspaceId,
      criteria,
    );

    if (!isDefined(agentAction)) {
      return {
        success: false,
        message: 'No approval matches this action',
        error: 'The approval belongs to another agent or to other arguments.',
      };
    }

    const affectedRecords = await call.findAffectedRecords();

    if (!hasSameAffectedRecords(agentAction.affectedRecords, affectedRecords)) {
      await this.agentActionRepository.update(
        workspaceId,
        { ...criteria, status: 'APPROVED' },
        { status: 'EXPIRED' },
      );

      return {
        success: false,
        message:
          'The approved action would now affect other records than the person saw. Nothing has changed.',
        error:
          'The data changed after approval. Request the action again so a person can review the new scope.',
      };
    }

    // The single conditional update is what makes an approval usable once, even
    // when two calls arrive together.
    const claim = await this.agentActionRepository.update(
      workspaceId,
      { ...criteria, status: 'APPROVED', expiresAt: MoreThan(new Date()) },
      { status: 'EXECUTING' },
    );

    if (claim.affected !== 1) {
      const current = await this.agentActionRepository.findOneBy(
        workspaceId,
        criteria,
      );

      return buildAgentActionStatusOutput(current ?? agentAction);
    }

    return this.executeAndRecord(workspaceId, agentAction.id, call.execute);
  }

  private async requestApproval({
    call,
    principal,
    argumentsDigest,
  }: {
    call: AgentActionCall;
    principal: AgentActionPrincipal;
    argumentsDigest: string;
  }): Promise<ToolOutput> {
    const { workspaceId } = call.context;
    const { principalKey } = principal;
    const now = new Date();

    await this.agentActionRepository.update(
      workspaceId,
      {
        principalKey,
        status: 'AWAITING_APPROVAL',
        expiresAt: LessThanOrEqual(now),
      },
      { status: 'EXPIRED' },
    );

    const open = await this.agentActionRepository.findOne(workspaceId, {
      where: [
        { principalKey, argumentsDigest, status: 'AWAITING_APPROVAL' },
        {
          principalKey,
          argumentsDigest,
          status: 'APPROVED',
          expiresAt: MoreThan(now),
        },
      ],
      order: { createdAt: 'DESC' },
    });

    if (isDefined(open)) {
      return buildAgentActionStatusOutput(open);
    }

    const awaitingCount = await this.agentActionRepository.count(workspaceId, {
      where: { principalKey, status: 'AWAITING_APPROVAL' },
    });

    if (awaitingCount >= MAX_AWAITING_AGENT_ACTIONS_PER_PRINCIPAL) {
      return {
        success: false,
        message: 'Too many actions are already waiting for approval',
        error:
          'Stop requesting new actions and ask the user to review the waiting ones first.',
      };
    }

    const inserted = await this.insertOrGetConflictingOutput({
      workspaceId,
      principal,
      idempotencyKey: call.options?.idempotencyKey,
      argumentsDigest,
      agentAction: {
        ...principal,
        ...this.buildCallColumns(call, argumentsDigest),
        affectedRecords: await call.findAffectedRecords(),
        status: 'AWAITING_APPROVAL',
        expiresAt: new Date(now.getTime() + AGENT_ACTION_APPROVAL_TTL_MS),
      },
    });

    return 'output' in inserted
      ? inserted.output
      : buildAgentActionStatusOutput(inserted.agentAction);
  }

  private buildCallColumns(
    { descriptor, args, options }: AgentActionCall,
    argumentsDigest: string,
  ) {
    return {
      toolName: descriptor.name,
      toolLabel: descriptor.label,
      arguments: args,
      argumentsDigest,
      idempotencyKey: options?.idempotencyKey ?? null,
    };
  }

  private async findOutcomeForIdempotencyKey({
    workspaceId,
    principal: { principalKey },
    idempotencyKey,
    argumentsDigest,
  }: {
    workspaceId: string;
    principal: AgentActionPrincipal;
    idempotencyKey: string;
    argumentsDigest: string;
  }): Promise<ToolOutput | undefined> {
    const previous = await this.agentActionRepository.findOneBy(workspaceId, {
      principalKey,
      idempotencyKey,
    });

    if (!isDefined(previous)) {
      return undefined;
    }

    if (previous.argumentsDigest !== argumentsDigest) {
      return {
        success: false,
        message: 'This idempotency key was already used',
        error:
          'The key belongs to a call with a different tool or arguments. Use a new key for a new action.',
      };
    }

    return buildAgentActionStatusOutput(previous);
  }

  private async insertOrGetConflictingOutput({
    workspaceId,
    principal,
    idempotencyKey,
    argumentsDigest,
    agentAction,
  }: {
    workspaceId: string;
    principal: AgentActionPrincipal;
    idempotencyKey?: string;
    argumentsDigest: string;
    agentAction: QueryDeepPartialEntity<AgentActionEntity>;
  }): Promise<{ agentAction: AgentActionEntity } | { output: ToolOutput }> {
    try {
      return {
        agentAction: await this.agentActionRepository.insertAndReturnOne(
          workspaceId,
          agentAction,
        ),
      };
    } catch (error) {
      const isUniqueViolation =
        error instanceof QueryFailedError &&
        error.driverError.code === POSTGRES_UNIQUE_VIOLATION_CODE;

      if (!isUniqueViolation) {
        throw error;
      }

      const output = isDefined(idempotencyKey)
        ? await this.findOutcomeForIdempotencyKey({
            workspaceId,
            principal,
            idempotencyKey,
            argumentsDigest,
          })
        : undefined;

      if (isDefined(output)) {
        return { output };
      }

      const concurrent = await this.agentActionRepository.findOneBy(
        workspaceId,
        {
          principalKey: principal.principalKey,
          argumentsDigest,
          status: 'AWAITING_APPROVAL',
        },
      );

      if (!isDefined(concurrent)) {
        throw error;
      }

      return { output: buildAgentActionStatusOutput(concurrent) };
    }
  }

  private async executeAndRecord(
    workspaceId: string,
    agentActionId: string,
    execute: () => Promise<ToolOutput>,
  ): Promise<ToolOutput> {
    let output: ToolOutput;

    try {
      output = await execute();
    } catch (error) {
      await this.recordOutcome(workspaceId, agentActionId, {
        success: false,
        message: 'The tool stopped with an error',
        error: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }

    await this.recordOutcome(workspaceId, agentActionId, output);

    return output;
  }

  // The tool already ran, so a write failure here must not read as a failed
  // tool. The row stays EXECUTING, which later reads as an unknown outcome.
  private async recordOutcome(
    workspaceId: string,
    agentActionId: string,
    output: ToolOutput,
  ): Promise<void> {
    try {
      await this.agentActionRepository.update(
        workspaceId,
        { id: agentActionId },
        {
          status: output.success ? 'SUCCEEDED' : 'FAILED',
          output: toRecordedToolOutput(output),
          finishedAt: new Date(),
        },
      );
    } catch (error) {
      this.logger.error(
        `Could not record the outcome of agent action ${agentActionId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
