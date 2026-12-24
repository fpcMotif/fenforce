import { type AgentActionStatus } from 'twenty-shared/ai';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { type AffectedRecords } from 'src/engine/core-modules/agent-action/types/affected-records.type';
import { type ToolOutput } from 'src/engine/core-modules/tool/types/tool-output.type';
import { WorkspaceRelatedEntity } from 'src/engine/workspace-manager/types/workspace-related-entity.type';

@Entity({ name: 'agentAction', schema: 'core' })
@Index('IDX_AGENT_ACTION_WORKSPACE_ID_CREATED_AT', ['workspaceId', 'createdAt'])
@Index(
  'IDX_AGENT_ACTION_AWAITING_APPROVAL_UNIQUE',
  ['workspaceId', 'principalKey', 'argumentsDigest'],
  { unique: true, where: `"status" = 'AWAITING_APPROVAL'` },
)
@Index(
  'IDX_AGENT_ACTION_IDEMPOTENCY_KEY_UNIQUE',
  ['workspaceId', 'principalKey', 'idempotencyKey'],
  { unique: true, where: `"idempotencyKey" IS NOT NULL` },
)
export class AgentActionEntity extends WorkspaceRelatedEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  toolName: string;

  @Column({ type: 'varchar' })
  toolLabel: string;

  @Column({ type: 'jsonb' })
  arguments: Record<string, unknown>;

  @Column({ type: 'varchar' })
  argumentsDigest: string;

  // The records the call matched when approval was requested.
  @Column({ type: 'jsonb', nullable: true })
  affectedRecords: AffectedRecords | null;

  @Column({ type: 'varchar' })
  status: AgentActionStatus;

  @Column({ type: 'varchar' })
  principalKey: string;

  // No foreign keys on the identities below: the trail has to outlive them.
  @Column({ type: 'uuid', nullable: true })
  userWorkspaceId: string | null;

  @Column({ type: 'uuid', nullable: true })
  apiKeyId: string | null;

  @Column({ type: 'uuid', nullable: true })
  applicationId: string | null;

  @Column({ type: 'uuid', nullable: true })
  threadId: string | null;

  @Column({ type: 'varchar', nullable: true })
  idempotencyKey: string | null;

  @Column({ type: 'uuid', nullable: true })
  decidedByUserWorkspaceId: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  finishedAt: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  output: ToolOutput | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
