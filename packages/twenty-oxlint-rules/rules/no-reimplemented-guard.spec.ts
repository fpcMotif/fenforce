import { RuleTester } from 'oxlint/plugins-dev';

import { rule, RULE_NAME } from './no-reimplemented-guard';

const ruleTester = new RuleTester();

const FRONT_FILE =
  '/project/packages/twenty-front/src/pages/convex-preview/SalesForm.tsx';

ruleTester.run(RULE_NAME, rule, {
  valid: [
    {
      code: "import { isDefined } from 'twenty-shared/utils'; const label = isDefined(project.amountMinor) ? 'Quoted' : 'Not quoted';",
      filename: FRONT_FILE,
    },
    {
      code: 'const isMissing = selected === undefined;',
      filename: FRONT_FILE,
    },
    {
      code: 'const isReady = account !== null && contact !== undefined;',
      filename: FRONT_FILE,
    },
    {
      code: 'const isOdd = value !== null || value !== undefined;',
      filename: FRONT_FILE,
    },
    {
      code: 'export const isDefined = <T>(value: T | undefined | null): value is T => value !== undefined && value !== null;',
      filename:
        '/project/packages/twenty-shared/src/utils/validation/isDefined.ts',
    },
    {
      code: 'const isDefinedCompany = (company: Company) => company.deletedAt === null;',
      filename: FRONT_FILE,
    },
  ],
  invalid: [
    {
      code: 'const hasAmount = project.amountMinor !== null && project.amountMinor !== undefined;',
      output: 'const hasAmount = isDefined(project.amountMinor);',
      filename: FRONT_FILE,
      errors: [{ messageId: 'useIsDefined' }],
    },
    {
      code: 'if (undefined === selected || selected === null) { fail(); }',
      output: 'if (!isDefined(selected)) { fail(); }',
      filename: FRONT_FILE,
      errors: [{ messageId: 'useIsDefined' }],
    },
    {
      code: 'const isDefined = <T>(value: T | null | undefined): value is T => value != null;',
      filename: '/project/packages/twenty-front/src/utils/isDefined.ts',
      errors: [{ messageId: 'guardRedefined' }],
    },
    {
      code: "function isNonEmptyString(value: unknown): value is string { return typeof value === 'string' && value.length > 0; }",
      filename:
        '/project/packages/twenty-server/src/engine/core-modules/foo/foo.util.ts',
      errors: [{ messageId: 'guardRedefined' }],
    },
  ],
});
