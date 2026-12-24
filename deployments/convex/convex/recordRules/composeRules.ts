import type { RecordRule, RulePack } from './contract';

export type PackedRule<TRecord, TFacts, TFollowUp> = {
  pack: string;
  rule: RecordRule<TRecord, TFacts, TFollowUp>;
};

export type RuleSet<TRecord, TFacts, TFollowUp> = {
  rules: readonly PackedRule<TRecord, TFacts, TFollowUp>[];
};

const requireUniqueNames = (kind: string, names: readonly string[]) => {
  const seen = new Set<string>();

  for (const name of names) {
    if (name.trim() === '') throw new Error(`A ${kind} needs a name`);
    if (seen.has(name)) throw new Error(`Duplicate ${kind} "${name}"`);
    seen.add(name);
  }
};

const orderPacks = <TRecord, TFacts, TFollowUp>(
  packs: readonly RulePack<TRecord, TFacts, TFollowUp>[],
) => {
  const packsByName = new Map(packs.map((pack) => [pack.name, pack]));
  const ordered = new Set<RulePack<TRecord, TFacts, TFollowUp>>();

  const visit = (
    pack: RulePack<TRecord, TFacts, TFollowUp>,
    path: readonly string[],
  ) => {
    if (path.includes(pack.name))
      throw new Error(
        `Pack dependency cycle: ${[...path, pack.name].join(' > ')}`,
      );
    for (const dependencyName of pack.dependsOn ?? []) {
      const dependency = packsByName.get(dependencyName);
      if (dependency === undefined)
        throw new Error(`Pack "${pack.name}" needs pack "${dependencyName}"`);
      visit(dependency, [...path, pack.name]);
    }
    ordered.add(pack);
  };

  for (const pack of packs) visit(pack, []);

  return [...ordered];
};

const requireOneSetterPerField = <TRecord, TFacts, TFollowUp>(
  rules: readonly RecordRule<TRecord, TFacts, TFollowUp>[],
) => {
  const setterByField = new Map<string, string>();

  for (const rule of rules) {
    if (rule.kind !== 'setFields') continue;
    for (const field of rule.sets) {
      const setter = setterByField.get(field);
      if (setter !== undefined)
        throw new Error(
          `Rules "${setter}" and "${rule.name}" both set "${field}"`,
        );
      setterByField.set(field, rule.name);
    }
  }
};

const requireFieldsSetBeforeRead = <TRecord, TFacts, TFollowUp>(
  rules: readonly RecordRule<TRecord, TFacts, TFollowUp>[],
) => {
  const setters = rules.filter((rule) => rule.kind === 'setFields');

  setters.forEach((reader, index) => {
    for (const setter of setters.slice(index + 1)) {
      const field = setter.sets.find((name) => reader.fields?.includes(name));
      if (field !== undefined)
        throw new Error(
          `Rule "${reader.name}" reads "${field}" before "${setter.name}" sets it`,
        );
    }
  });
};

export const composeRules = <TRecord, TFacts, TFollowUp>(
  packs: readonly RulePack<TRecord, TFacts, TFollowUp>[],
): RuleSet<TRecord, TFacts, TFollowUp> => {
  requireUniqueNames(
    'pack',
    packs.map((pack) => pack.name),
  );
  const packedRules = orderPacks(packs).flatMap((pack) =>
    pack.rules.map((rule) => ({ pack: pack.name, rule })),
  );
  const rules = packedRules.map(({ rule }) => rule);
  requireUniqueNames(
    'rule',
    rules.map((rule) => rule.name),
  );
  requireOneSetterPerField(rules);
  requireFieldsSetBeforeRead(rules);

  return { rules: packedRules };
};
