import type { RuleSet } from './composeRules';
import type { RuleDescription } from './contract';

export const describeRules = <TRecord, TFacts, TFollowUp>(
  ruleSet: RuleSet<TRecord, TFacts, TFollowUp>,
): RuleDescription[] =>
  ruleSet.rules.map(({ pack, rule }) => ({
    pack,
    name: rule.name,
    kind: rule.kind,
    description: rule.description,
    on: [...rule.on],
    fields: rule.fields === undefined ? null : [...rule.fields],
    sets: rule.kind === 'setFields' ? [...rule.sets] : [],
    conditional: rule.when !== undefined,
    bypassPermission: rule.bypassPermission ?? null,
  }));
