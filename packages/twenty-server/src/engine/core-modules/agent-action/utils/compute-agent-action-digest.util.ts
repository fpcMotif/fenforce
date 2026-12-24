import { createHash } from 'crypto';

import { isArray, isObject } from '@sniptt/guards';

const sortKeysDeep = (value: unknown): unknown => {
  if (isArray(value)) {
    return value.map(sortKeysDeep);
  }

  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([keyA], [keyB]) => (keyA < keyB ? -1 : 1))
        .map(([key, entryValue]) => [key, sortKeysDeep(entryValue)]),
    );
  }

  return value;
};

// jsonb does not keep key order, so stored arguments only compare equal to the
// ones that were approved once both are put in the same order.
export const computeAgentActionDigest = (
  toolName: string,
  args: Record<string, unknown>,
): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        toolName,
        sortKeysDeep(JSON.parse(JSON.stringify(args))),
      ]),
    )
    .digest('hex');
