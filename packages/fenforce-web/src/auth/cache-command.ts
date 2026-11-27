import { Command } from '@effect/ui';
import { Effect } from 'effect';
import { ConvexClientService } from '../services/convex-client-service.ts';

export class ClearCacheCommand extends Command.Service<ClearCacheCommand>()(
  'fenforce-web/ClearCache',
  {},
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* buildClearCacheLayer() {
      const client = yield* ConvexClientService;

      return () => client.clearCache;
    }),
  );
}

export const ClearCacheCommandLayer = ClearCacheCommand.layer;
