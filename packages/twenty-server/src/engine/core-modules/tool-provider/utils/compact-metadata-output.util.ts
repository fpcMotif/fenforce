import { isDefined } from 'twenty-shared/utils';
type CompactConfig = {
  stripWhenNullish?: string[];
  stripWhenFalse?: string[];
  stripWhenTrue?: string[];
};

export const compactMetadataOutput = (
  metadata: Record<string, unknown>,
  config: CompactConfig,
): Record<string, unknown> => {
  const result = { ...metadata };

  for (const key of config.stripWhenNullish ?? []) {
    if (!isDefined(result[key])) {
      delete result[key];
    }
  }

  for (const key of config.stripWhenFalse ?? []) {
    if (result[key] === false) {
      delete result[key];
    }
  }

  for (const key of config.stripWhenTrue ?? []) {
    if (result[key] === true) {
      delete result[key];
    }
  }

  return result;
};
