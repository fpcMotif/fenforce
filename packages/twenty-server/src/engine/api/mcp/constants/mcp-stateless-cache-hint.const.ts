import { type CacheHint } from '@modelcontextprotocol/server';

// Tools and instructions depend on the caller's role, so a shared proxy must
// never reuse them across callers.
export const MCP_STATELESS_CACHE_HINT: CacheHint = {
  ttlMs: 5 * 60 * 1000,
  cacheScope: 'private',
};
