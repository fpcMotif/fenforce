import { type CollectedTokenLeaf } from '../types/CollectedTokenLeaf';
import { GENERATED_TYPESCRIPT_HEADER } from './generatedTypeScriptHeader';
import { quoteSingle } from './quoteSingle';

export const buildStylexTokens = (leaves: CollectedTokenLeaf[]): string => {
  const entries = leaves.map((leaf) => `  ${quoteSingle(leaf.varName)}: null,`);

  return `${GENERATED_TYPESCRIPT_HEADER}
import * as stylex from '@stylexjs/stylex';

export const themeTokens = stylex.defineVars({
${entries.join('\n')}
});
`;
};
