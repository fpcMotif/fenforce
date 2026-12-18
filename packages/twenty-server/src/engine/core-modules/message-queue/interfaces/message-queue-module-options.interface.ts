import { type EventEmitter2 } from '@nestjs/event-emitter';

import { type BullMQDriverOptions } from 'src/engine/core-modules/message-queue/drivers/bullmq.driver';
import { type MetricsService } from 'src/engine/core-modules/metrics/metrics.service';
import { type TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

export const MessageQueueDriverType = {
  BullMQ: 'bull-mq',
  Sync: 'sync',
} as const;

export type MessageQueueDriverType =
  (typeof MessageQueueDriverType)[keyof typeof MessageQueueDriverType];

export interface BullMQDriverFactoryOptions {
  type: typeof MessageQueueDriverType.BullMQ;
  options: BullMQDriverOptions;
  metricsService: MetricsService;
  twentyConfigService: TwentyConfigService;
  eventEmitter: EventEmitter2;
}

export interface SyncDriverFactoryOptions {
  type: typeof MessageQueueDriverType.Sync;
  // oxlint-disable-next-line typescript/no-explicit-any
  options: Record<string, any>;
}

export type MessageQueueModuleOptions =
  | BullMQDriverFactoryOptions
  | SyncDriverFactoryOptions;
