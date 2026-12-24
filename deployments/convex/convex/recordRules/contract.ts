export type RecordOperation = 'create' | 'update' | 'delete';

export type RecordFieldName<TRecord> = Extract<keyof TRecord, string>;

export type RecordChange<TRecord> = {
  id: string;
  before: Readonly<TRecord> | null;
  after: Readonly<TRecord> | null;
};

export type RuleInput<TRecord, TFacts> = {
  id: string;
  operation: RecordOperation;
  before: Readonly<TRecord> | null;
  // On delete this is the record being removed.
  record: Readonly<TRecord>;
  facts: TFacts;
};

type RuleBase<TRecord, TFacts, TOperation extends RecordOperation> = {
  name: string;
  description: string;
  on: readonly TOperation[];
  // Updates skip the rule unless one of these fields changed.
  fields?: readonly RecordFieldName<TRecord>[];
  when?: (input: RuleInput<TRecord, TFacts>) => boolean;
  // Permission that lets an actor skip the rule. Without it nobody can.
  bypassPermission?: string;
};

export type SetFieldsRule<TRecord, TFacts> = RuleBase<
  TRecord,
  TFacts,
  'create' | 'update'
> & {
  kind: 'setFields';
  sets: readonly RecordFieldName<TRecord>[];
  run: (input: RuleInput<TRecord, TFacts>) => Partial<TRecord>;
};

export type RuleProblem<TRecord> = {
  message: string;
  field?: RecordFieldName<TRecord>;
};

export type CheckRule<TRecord, TFacts> = RuleBase<
  TRecord,
  TFacts,
  RecordOperation
> & {
  kind: 'check';
  run: (input: RuleInput<TRecord, TFacts>) => RuleProblem<TRecord> | null;
};

export type FollowUpRule<TRecord, TFacts, TFollowUp> = RuleBase<
  TRecord,
  TFacts,
  RecordOperation
> & {
  kind: 'followUp';
  run: (input: RuleInput<TRecord, TFacts>) => readonly TFollowUp[];
};

export type RecordRule<TRecord, TFacts, TFollowUp> =
  | SetFieldsRule<TRecord, TFacts>
  | CheckRule<TRecord, TFacts>
  | FollowUpRule<TRecord, TFacts, TFollowUp>;

export type RulePack<TRecord, TFacts, TFollowUp> = {
  name: string;
  dependsOn?: readonly string[];
  rules: readonly RecordRule<TRecord, TFacts, TFollowUp>[];
};

export type RuleBypass = {
  rules: readonly string[];
  reason: string;
  permissions: readonly string[];
};

export type RecordPlan<TRecord, TFollowUp> = {
  id: string;
  operation: RecordOperation;
  after: TRecord | null;
  setFields: { rule: string; fields: RecordFieldName<TRecord>[] }[];
  problems: (RuleProblem<TRecord> & { rule: string })[];
  followUps: { rule: string; followUp: TFollowUp }[];
  bypassedRules: string[];
};

export type ChangePlan<TRecord, TFollowUp> = {
  allowed: boolean;
  bypassReason: string | null;
  records: RecordPlan<TRecord, TFollowUp>[];
};

export type RuleDescription = {
  pack: string;
  name: string;
  kind: 'setFields' | 'check' | 'followUp';
  description: string;
  on: RecordOperation[];
  fields: string[] | null;
  sets: string[];
  conditional: boolean;
  bypassPermission: string | null;
};
