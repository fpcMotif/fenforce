import { convexTest } from 'convex-test';
import { describe, expect, it, vi } from 'vitest';

import {
  draftQuote,
  quoteBasicsPack,
  tradeTermsPack,
} from '../../testing/quoteRuleFixtures';
import type {
  FixtureFacts,
  FixtureFollowUp,
  FixtureQuote,
} from '../../testing/quoteRuleFixtures';
import { signedInAs } from '../../testing/sessionFixtures';
import type { Doc } from '../_generated/dataModel';
import schema from '../schema';
import { composeRules, describeRules, planChanges } from './index';
import type { RecordRule, RulePack } from './index';

const modules = import.meta.glob('../**/*.ts');
const facts: FixtureFacts = { minimumPriceCents: 400 };
const quoteRules = composeRules([tradeTermsPack, quoteBasicsPack]);

const planUpdate = (
  patch: Partial<FixtureQuote>,
  bypass?: Parameters<typeof planChanges>[1]['bypass'],
) =>
  planChanges(quoteRules, {
    changes: [
      { id: 'quote-1', before: draftQuote, after: { ...draftQuote, ...patch } },
    ],
    facts,
    bypass,
  });

const packOf = (
  name: string,
  rules: RecordRule<FixtureQuote, FixtureFacts, FixtureFollowUp>[] = [],
  dependsOn: string[] = [],
): RulePack<FixtureQuote, FixtureFacts, FixtureFollowUp> => ({
  name,
  rules,
  dependsOn,
});

const setter = (
  name: string,
  sets: (keyof FixtureQuote)[],
  fields: (keyof FixtureQuote)[] = [],
  patch: Partial<FixtureQuote> = {},
): RecordRule<FixtureQuote, FixtureFacts, FixtureFollowUp> => ({
  kind: 'setFields',
  name,
  description: name,
  on: ['create', 'update'],
  fields,
  sets,
  run: () => patch,
});

describe('composing packs', () => {
  it('runs a pack after the packs it depends on, whatever order they are listed in', () => {
    expect(describeRules(quoteRules).map(({ pack }) => pack)).toEqual([
      'quote-basics',
      'quote-basics',
      'trade-terms',
      'trade-terms',
      'trade-terms',
    ]);
  });

  it.each([
    ['a missing dependency', [tradeTermsPack], 'needs pack "quote-basics"'],
    [
      'a dependency cycle',
      [packOf('a', [], ['b']), packOf('b', [], ['a'])],
      'a > b > a',
    ],
    ['two packs with one name', [packOf('a'), packOf('a')], 'Duplicate pack'],
    [
      'two rules with one name',
      [
        packOf('a', [setter('same', ['status'])]),
        packOf('b', [setter('same', ['quantity'])]),
      ],
      'Duplicate rule',
    ],
    [
      'two rules that set one field',
      [
        packOf('a', [setter('first', ['status'])]),
        packOf('b', [setter('second', ['status'])]),
      ],
      '"first" and "second" both set "status"',
    ],
    [
      'a rule that reads a field before it is set',
      [
        packOf('a', [
          setter('reader', ['totalCents'], ['quantity']),
          setter('writer', ['quantity']),
        ]),
      ],
      '"reader" reads "quantity" before "writer" sets it',
    ],
  ])('refuses %s', (_label, packs, message) => {
    expect(() => composeRules(packs)).toThrow(message);
  });
});

describe('planning changes', () => {
  it('sets calculated fields without changing the caller’s record', () => {
    const after = Object.freeze({ ...draftQuote, quantity: 20 });
    const plan = planChanges(quoteRules, {
      changes: [{ id: 'quote-1', before: draftQuote, after }],
      facts,
    });
    expect(plan.records[0]).toMatchObject({
      after: { quantity: 20, totalCents: 10_000 },
      setFields: [{ rule: 'quote-total', fields: ['totalCents'] }],
    });
    expect(after.totalCents).toBe(5000);
  });

  it('overwrites a direct edit to a calculated field', () => {
    expect(planUpdate({ totalCents: 1 }).records[0]?.after?.totalCents).toBe(
      5000,
    );
  });

  it('reports every problem at once and holds back follow-ups', () => {
    const plan = planUpdate({
      status: 'sent',
      unitPriceCents: 300,
      deliveryPlace: ' ',
    });
    expect(plan.allowed).toBe(false);
    expect(plan.records[0]).toMatchObject({
      problems: [
        { rule: 'delivery-place-named', field: 'deliveryPlace' },
        { rule: 'minimum-price', field: 'unitPriceCents' },
      ],
      followUps: [],
    });
  });

  it('creates a follow-up only when the watched field changes', () => {
    const sentQuote: FixtureQuote = { ...draftQuote, status: 'sent' };
    expect(planUpdate({ status: 'sent' }).records[0]?.followUps).toEqual([
      {
        rule: 'chase-sent-quote',
        followUp: { type: 'createTask', title: 'Follow up quote-1' },
      },
    ]);
    const secondSave = planChanges(quoteRules, {
      changes: [
        {
          id: 'quote-1',
          before: sentQuote,
          after: { ...sentQuote, deliveryPlace: 'Shanghai' },
        },
      ],
      facts,
    });
    expect(secondSave.records[0]?.followUps).toEqual([]);
  });

  it('leaves old bad data alone until someone edits that field', () => {
    const oldQuote = { ...draftQuote, deliveryPlace: '' };
    const plan = planChanges(quoteRules, {
      changes: [
        {
          id: 'quote-1',
          before: oldQuote,
          after: { ...oldQuote, quantity: 3 },
        },
      ],
      facts,
    });
    expect(plan.allowed).toBe(true);
  });

  it('checks deletes against the record being removed', () => {
    const plan = planChanges(quoteRules, {
      changes: [
        { id: 'draft', before: draftQuote, after: null },
        { id: 'sent', before: { ...draftQuote, status: 'sent' }, after: null },
      ],
      facts,
    });
    expect(
      plan.records.map(({ id, after, problems }) => [
        id,
        after,
        problems.length,
      ]),
    ).toEqual([
      ['draft', null, 0],
      ['sent', null, 1],
    ]);
    expect(plan.allowed).toBe(false);
  });

  it('plans 200 records and names only the ones that fail', () => {
    const changes = Array.from({ length: 200 }, (_, index) => ({
      id: `quote-${index}`,
      before: null,
      after: { ...draftQuote, unitPriceCents: index === 150 ? 1 : 500 },
    }));
    const plan = planChanges(quoteRules, { changes, facts });
    expect(
      plan.records
        .filter(({ problems }) => problems.length > 0)
        .map(({ id }) => id),
    ).toEqual(['quote-150']);
  });

  it('refuses the same record twice in one batch', () => {
    const change = { id: 'quote-1', before: null, after: draftQuote };
    expect(() =>
      planChanges(quoteRules, { changes: [change, change], facts }),
    ).toThrow('DUPLICATE_RECORD_CHANGE');
  });

  it('refuses a rule that sets a field it did not declare', () => {
    const rules = composeRules([
      packOf('a', [setter('sneaky', ['status'], [], { quantity: 0 })]),
    ]);
    expect(() =>
      planChanges(rules, {
        changes: [{ id: 'quote-1', before: null, after: draftQuote }],
        facts,
      }),
    ).toThrow('undeclared field "quantity"');
  });

  it('compares nested values, not object identity', () => {
    const run = vi.fn(() => null);
    const rules = composeRules<{ tags: { name: string }[] }, null, never>([
      {
        name: 'a',
        rules: [
          {
            kind: 'check',
            name: 'tags',
            description: 'tags',
            on: ['update'],
            fields: ['tags'],
            run,
          },
        ],
      },
    ]);
    const planTags = (name: string) =>
      planChanges(rules, {
        changes: [
          {
            id: 'a',
            before: { tags: [{ name: 'x' }] },
            after: { tags: [{ name }] },
          },
        ],
        facts: null,
      });
    planTags('x');
    expect(run).not.toHaveBeenCalled();
    planTags('y');
    expect(run).toHaveBeenCalledOnce();
  });
});

describe('bypassing a rule', () => {
  const bypass = {
    rules: ['minimum-price'],
    reason: 'Sample order',
    permissions: ['price-exception'],
  };

  it('skips the named rule for a permitted actor and records it', () => {
    const plan = planUpdate({ unitPriceCents: 300 }, bypass);
    expect(plan).toMatchObject({
      allowed: true,
      bypassReason: 'Sample order',
      records: [{ bypassedRules: ['minimum-price'] }],
    });
  });

  it.each([
    ['without the permission', { permissions: [] }, 'RULE_BYPASS_FORBIDDEN'],
    [
      'for a rule nobody may skip',
      { rules: ['delivery-place-named'] },
      'RULE_BYPASS_FORBIDDEN',
    ],
    ['for an unknown rule', { rules: ['missing'] }, 'RULE_NOT_FOUND'],
    ['without a reason', { reason: ' ' }, 'RULE_BYPASS_REASON_REQUIRED'],
  ])('refuses a bypass %s', (_label, patch, message) => {
    expect(() =>
      planUpdate({ unitPriceCents: 300 }, { ...bypass, ...patch }),
    ).toThrow(message);
  });
});

it('describes the rules as plain data an agent can read', () => {
  const descriptions = describeRules(quoteRules);
  expect(JSON.parse(JSON.stringify(descriptions))).toEqual(descriptions);
  expect(descriptions).toContainEqual({
    pack: 'trade-terms',
    name: 'minimum-price',
    kind: 'check',
    description: 'Unit price cannot go below the minimum price.',
    on: ['create', 'update'],
    fields: ['unitPriceCents'],
    sets: [],
    conditional: false,
    bypassPermission: 'price-exception',
  });
});

it('previews and then saves a real company record in one transaction', async () => {
  const companyRules = composeRules<Doc<'workspaceCompanies'>, null, never>([
    {
      name: 'company-basics',
      rules: [
        {
          kind: 'setFields',
          name: 'tidy-name',
          description: 'Company names keep single spaces.',
          on: ['update'],
          fields: ['name'],
          sets: ['name'],
          run: ({ record }) => ({
            name: record.name.trim().replaceAll(/\s+/g, ' '),
          }),
        },
        {
          kind: 'check',
          name: 'name-required',
          description: 'A company needs a name.',
          on: ['update'],
          fields: ['name'],
          run: ({ record }) =>
            record.name === ''
              ? { field: 'name', message: 'Enter a company name.' }
              : null,
        },
      ],
    },
  ]);
  const test = convexTest(schema, modules);
  const { userId } = await signedInAs(test, 'Alice');
  const companyId = await test.run(async ({ db }) => {
    const createdAt = Date.now();
    const workspaceId = await db.insert('workspaces', {
      name: 'Alice workspace',
      createdByUserId: userId,
      createdAt,
    });
    const memberId = await db.insert('workspaceMembers', {
      workspaceId,
      userId,
      displayName: 'Alice',
      role: 'member',
      createdAt,
    });

    return db.insert('workspaceCompanies', {
      workspaceId,
      revision: 1,
      name: 'Northstar',
      domainName: {
        primaryLinkUrl: '',
        primaryLinkLabel: '',
        secondaryLinks: [],
      },
      accountOwnerId: null,
      createdBy: memberId,
      updatedBy: memberId,
      createdAt,
      updatedAt: createdAt,
      deletedAt: null,
    });
  });
  const rename = (name: string, save: boolean) =>
    test.run(async (context) => {
      const before = await context.db.get(companyId);
      if (before === null) throw new Error('Company not found');
      const plan = planChanges(companyRules, {
        changes: [{ id: companyId, before, after: { ...before, name } }],
        facts: null,
      });
      const after = plan.records[0]?.after ?? null;
      if (save && plan.allowed && after !== null)
        await context.db.replace(companyId, after);
      return plan;
    });
  const readName = () =>
    test.run(async (context) => (await context.db.get(companyId))?.name);

  const preview = await rename('  Northstar   Trading ', false);
  expect(preview.records[0]?.after?.name).toBe('Northstar Trading');
  expect(await readName()).toBe('Northstar');
  expect((await rename('   ', true)).allowed).toBe(false);
  expect(await readName()).toBe('Northstar');
  await rename('  Northstar   Trading ', true);
  expect(await readName()).toBe('Northstar Trading');
});
