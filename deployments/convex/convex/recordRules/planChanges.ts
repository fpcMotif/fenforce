import { ConvexError } from 'convex/values';

import type { RuleSet } from './composeRules';
import type {
  ChangePlan,
  RecordChange,
  RecordOperation,
  RecordPlan,
  RecordRule,
  RuleBypass,
  RuleInput,
  SetFieldsRule,
} from './contract';
import { isSameValue } from './isSameValue';

const readOperation = <TRecord>(
  change: RecordChange<TRecord>,
): RecordOperation => {
  if (change.before === null) return 'create';

  return change.after === null ? 'delete' : 'update';
};

const isTriggered = <TRecord, TFacts, TFollowUp>(
  rule: RecordRule<TRecord, TFacts, TFollowUp>,
  input: RuleInput<TRecord, TFacts>,
) => {
  const { before, operation, record } = input;
  const operations: readonly RecordOperation[] = rule.on;
  if (!operations.includes(operation)) return false;
  if (operation === 'update' && rule.fields !== undefined) {
    // A direct edit to a field the rule sets must rerun the rule, or the edit would stick.
    const watched =
      rule.kind === 'setFields' ? [...rule.fields, ...rule.sets] : rule.fields;
    if (watched.every((field) => isSameValue(before?.[field], record[field])))
      return false;
  }

  return rule.when === undefined || rule.when(input);
};

const applySetFields = <TRecord, TFacts, TFollowUp>(
  rule: SetFieldsRule<TRecord, TFacts>,
  input: RuleInput<TRecord, TFacts>,
  plan: RecordPlan<TRecord, TFollowUp>,
): Readonly<TRecord> => {
  const patch = rule.run(input);
  const undeclared = Object.keys(patch).find(
    (key) => !rule.sets.some((field) => field === key),
  );
  if (undeclared !== undefined)
    throw new Error(`Rule "${rule.name}" set undeclared field "${undeclared}"`);
  const fields = rule.sets.filter(
    (field) =>
      Object.hasOwn(patch, field) &&
      !isSameValue(input.record[field], patch[field]),
  );
  if (fields.length === 0) return input.record;
  plan.setFields.push({ rule: rule.name, fields });

  return { ...input.record, ...patch };
};

const runRule = <TRecord, TFacts, TFollowUp>(
  rule: RecordRule<TRecord, TFacts, TFollowUp>,
  input: RuleInput<TRecord, TFacts>,
  plan: RecordPlan<TRecord, TFollowUp>,
): Readonly<TRecord> => {
  if (rule.kind === 'setFields') return applySetFields(rule, input, plan);
  if (rule.kind === 'check') {
    const problem = rule.run(input);
    if (problem !== null) plan.problems.push({ rule: rule.name, ...problem });
  } else {
    for (const followUp of rule.run(input))
      plan.followUps.push({ rule: rule.name, followUp });
  }

  return input.record;
};

const runRulesOfKind = <TRecord, TFacts, TFollowUp>(
  kind: RecordRule<TRecord, TFacts, TFollowUp>['kind'],
  ruleSet: RuleSet<TRecord, TFacts, TFollowUp>,
  bypassed: ReadonlySet<string>,
  input: RuleInput<TRecord, TFacts>,
  plan: RecordPlan<TRecord, TFollowUp>,
): RuleInput<TRecord, TFacts> => {
  let current = input;

  for (const { rule } of ruleSet.rules) {
    if (rule.kind !== kind || !isTriggered(rule, current)) continue;
    if (bypassed.has(rule.name)) plan.bypassedRules.push(rule.name);
    else current = { ...current, record: runRule(rule, current, plan) };
  }

  return current;
};

const planChange = <TRecord, TFacts, TFollowUp>(
  ruleSet: RuleSet<TRecord, TFacts, TFollowUp>,
  change: RecordChange<TRecord>,
  facts: TFacts,
  bypassed: ReadonlySet<string>,
): RecordPlan<TRecord, TFollowUp> => {
  const { id, before, after } = change;
  const operation = readOperation(change);
  const record = after ?? before;
  if (record === null)
    throw new Error(`Change "${id}" has neither a before nor an after record`);
  const plan: RecordPlan<TRecord, TFollowUp> = {
    id,
    operation,
    after: null,
    setFields: [],
    problems: [],
    followUps: [],
    bypassedRules: [],
  };
  const input = { id, operation, before, record, facts };
  const finalInput = runRulesOfKind(
    'setFields',
    ruleSet,
    bypassed,
    input,
    plan,
  );
  runRulesOfKind('check', ruleSet, bypassed, finalInput, plan);
  if (plan.problems.length === 0)
    runRulesOfKind('followUp', ruleSet, bypassed, finalInput, plan);

  return {
    ...plan,
    after: operation === 'delete' ? null : { ...finalInput.record },
  };
};

const authorizeBypass = <TRecord, TFacts, TFollowUp>(
  ruleSet: RuleSet<TRecord, TFacts, TFollowUp>,
  bypass: RuleBypass,
): ReadonlySet<string> => {
  if (bypass.reason.trim() === '')
    throw new ConvexError('RULE_BYPASS_REASON_REQUIRED');
  for (const name of bypass.rules) {
    const rule = ruleSet.rules.find(
      (packed) => packed.rule.name === name,
    )?.rule;
    if (rule === undefined) throw new ConvexError('RULE_NOT_FOUND');
    if (
      rule.bypassPermission === undefined ||
      !bypass.permissions.includes(rule.bypassPermission)
    )
      throw new ConvexError('RULE_BYPASS_FORBIDDEN');
  }

  return new Set(bypass.rules);
};

export const planChanges = <TRecord, TFacts, TFollowUp>(
  ruleSet: RuleSet<TRecord, TFacts, TFollowUp>,
  request: {
    changes: readonly RecordChange<TRecord>[];
    facts: TFacts;
    bypass?: RuleBypass;
  },
): ChangePlan<TRecord, TFollowUp> => {
  const { bypass, changes, facts } = request;
  if (new Set(changes.map(({ id }) => id)).size !== changes.length)
    throw new ConvexError('DUPLICATE_RECORD_CHANGE');
  const bypassed =
    bypass === undefined ? new Set<string>() : authorizeBypass(ruleSet, bypass);
  const records = changes.map((change) =>
    planChange(ruleSet, change, facts, bypassed),
  );

  return {
    allowed: records.every(({ problems }) => problems.length === 0),
    bypassReason: bypass?.reason ?? null,
    records,
  };
};
