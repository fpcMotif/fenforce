import { RuleTester } from 'oxlint/plugins-dev';

import { rule, RULE_NAME } from './no-throw-in-flat-entity-validator';

const ruleTester = new RuleTester();

const VALIDATORS =
  '/project/packages/twenty-server/src/engine/workspace-manager/workspace-migration/workspace-migration-builder/validators';
const THROWING_VALIDATOR =
  "class FlatWebhookValidatorService { validateFlatWebhookCreation() { throw new Error('Target URL is required'); } }";

ruleTester.run(RULE_NAME, rule, {
  valid: [
    {
      code: "class FlatWebhookValidatorService { validateFlatWebhookCreation() { const validationResult = { errors: [] }; validationResult.errors.push({ code: 'INVALID_TARGET_URL' }); return validationResult; } }",
      filename: `${VALIDATORS}/services/flat-webhook-validator.service.ts`,
    },
    {
      code: THROWING_VALIDATOR,
      filename: `${VALIDATORS}/services/__tests__/flat-webhook-validator.service.spec.ts`,
    },
    {
      code: THROWING_VALIDATOR,
      filename: `${VALIDATORS}/utils/validate-skill-name-uniqueness.util.ts`,
    },
    {
      code: THROWING_VALIDATOR,
      filename:
        '/project/packages/twenty-server/src/engine/metadata-modules/webhook/webhook.service.ts',
    },
  ],
  invalid: [
    {
      code: THROWING_VALIDATOR,
      filename: `${VALIDATORS}/services/flat-webhook-validator.service.ts`,
      errors: [{ messageId: 'noThrowInFlatEntityValidator' }],
    },
    {
      code: "class FlatSkillValidatorService { validateFlatSkillUpdate({ flatEntityUpdate }) { if (flatEntityUpdate.name === '') { throw new SkillException('Name is required'); } return { errors: [] }; } }",
      filename: `${VALIDATORS}/services/flat-skill-validator.service.ts`,
      errors: [{ messageId: 'noThrowInFlatEntityValidator' }],
    },
  ],
});
