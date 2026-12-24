import { QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

@RegisteredInstanceCommand('2.44.0', 1798117432742)
export class AddAgentActionFastInstanceCommand implements FastInstanceCommand {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE TABLE "core"."agentAction" ("workspaceId" uuid NOT NULL, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "toolName" character varying NOT NULL, "toolLabel" character varying NOT NULL, "arguments" jsonb NOT NULL, "argumentsDigest" character varying NOT NULL, "affectedRecords" jsonb, "status" character varying NOT NULL, "principalKey" character varying NOT NULL, "userWorkspaceId" uuid, "apiKeyId" uuid, "applicationId" uuid, "threadId" uuid, "idempotencyKey" character varying, "decidedByUserWorkspaceId" uuid, "decidedAt" TIMESTAMP WITH TIME ZONE, "expiresAt" TIMESTAMP WITH TIME ZONE, "finishedAt" TIMESTAMP WITH TIME ZONE, "output" jsonb, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0afcdc099e63cb8a1c6a132acb7" PRIMARY KEY ("id"))');
    await queryRunner.query('CREATE UNIQUE INDEX "IDX_AGENT_ACTION_IDEMPOTENCY_KEY_UNIQUE" ON "core"."agentAction" ("workspaceId", "principalKey", "idempotencyKey") WHERE "idempotencyKey" IS NOT NULL');
    await queryRunner.query('CREATE UNIQUE INDEX "IDX_AGENT_ACTION_AWAITING_APPROVAL_UNIQUE" ON "core"."agentAction" ("workspaceId", "principalKey", "argumentsDigest") WHERE "status" = \'AWAITING_APPROVAL\'');
    await queryRunner.query('CREATE INDEX "IDX_AGENT_ACTION_WORKSPACE_ID_CREATED_AT" ON "core"."agentAction" ("workspaceId", "createdAt") ');
    await queryRunner.query('ALTER TABLE "core"."agentAction" ADD CONSTRAINT "FK_59fd66e6af0077f8d0df6b603fe" FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace"("id") ON DELETE CASCADE ON UPDATE NO ACTION');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "core"."agentAction" DROP CONSTRAINT "FK_59fd66e6af0077f8d0df6b603fe"');
    await queryRunner.query('DROP INDEX "core"."IDX_AGENT_ACTION_WORKSPACE_ID_CREATED_AT"');
    await queryRunner.query('DROP INDEX "core"."IDX_AGENT_ACTION_AWAITING_APPROVAL_UNIQUE"');
    await queryRunner.query('DROP INDEX "core"."IDX_AGENT_ACTION_IDEMPOTENCY_KEY_UNIQUE"');
    await queryRunner.query('DROP TABLE "core"."agentAction"');
  }
}
