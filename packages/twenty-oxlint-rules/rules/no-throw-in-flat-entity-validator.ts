import { defineRule } from '@oxlint/plugins';

export const RULE_NAME = 'no-throw-in-flat-entity-validator';

const FLAT_ENTITY_VALIDATOR_FILE_REGEX =
  /\/workspace-migration-builder\/validators\/services\/[^/]+-validator\.service\.ts$/;

export const rule = defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Flat entity validators report every failure in the returned errors array, so they must not throw',
    },
    schema: [],
    messages: {
      noThrowInFlatEntityValidator:
        'Flat entity validators must not throw. Push { code, message, userFriendlyMessage } onto validationResult.errors and return it, so the caller receives every failure at once.',
    },
  },
  create: (context) => {
    if (!FLAT_ENTITY_VALIDATOR_FILE_REGEX.test(context.filename)) {
      return {};
    }

    return {
      ThrowStatement: (node: any) => {
        context.report({ node, messageId: 'noThrowInFlatEntityValidator' });
      },
    };
  },
});
