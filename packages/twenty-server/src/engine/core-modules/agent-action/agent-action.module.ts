import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AgentActionResolver } from 'src/engine/core-modules/agent-action/agent-action.resolver';
import { AgentActionEntity } from 'src/engine/core-modules/agent-action/entities/agent-action.entity';
import { AgentActionGateService } from 'src/engine/core-modules/agent-action/services/agent-action-gate.service';
import { AgentActionService } from 'src/engine/core-modules/agent-action/services/agent-action.service';
import { FeatureFlagModule } from 'src/engine/core-modules/feature-flag/feature-flag.module';
import { PermissionsModule } from 'src/engine/metadata-modules/permissions/permissions.module';
import { provideWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/provide-workspace-scoped-repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([AgentActionEntity]),
    FeatureFlagModule,
    PermissionsModule,
  ],
  providers: [
    provideWorkspaceScopedRepository(AgentActionEntity),
    AgentActionGateService,
    AgentActionService,
    AgentActionResolver,
  ],
  exports: [AgentActionGateService],
})
export class AgentActionModule {}
