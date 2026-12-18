#!/usr/bin/env bun
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const artifactDirectory = dirname(fileURLToPath(import.meta.url));
const repository = resolve(artifactDirectory, '../..');
const baselinePath = join(artifactDirectory, 'style-debt-baseline.json');
const argumentsList = process.argv.slice(2);

const TYPESCRIPT_ROOTS = [
  'packages/twenty-front/src',
  'packages/twenty-server/src',
  'packages/twenty-shared/src',
  'packages/twenty-ui/src',
  'deployments/convex/convex',
];

const RULES = [
  {
    name: 'explicit-any',
    roots: TYPESCRIPT_ROOTS,
    pattern: /:\s*any\b|\bas any\b|<any[,>]|\bany\[\]/g,
    fix: 'Give the value a real type, or `unknown` plus a guard.',
  },
  {
    name: 'enum',
    roots: TYPESCRIPT_ROOTS,
    pattern: /^\s*(?:export\s+)?(?:declare\s+)?(?:const\s+)?enum\s+\w+/gm,
    fix: 'Use a string literal union, unless GraphQL needs the enum.',
  },
  {
    name: 'jsdoc-block',
    roots: TYPESCRIPT_ROOTS,
    pattern: /\/\*\*/g,
    fix: 'Carry the intent in names and types, or use a short `//` comment.',
  },
  {
    name: 'undefined-check-beside-is-defined',
    roots: ['packages/twenty-front/src', 'packages/twenty-server/src'],
    onlySource:
      /import \{[^}]*\bisDefined\b[^}]*\} from 'twenty-shared\/utils'/,
    pattern: /[!=]== undefined\b/g,
    fix: 'Use the isDefined this file already imports. If null must behave differently from undefined here, keep the comparison and run this script with --record-baseline.',
  },
  {
    name: 'inline-string-default',
    roots: ['deployments/convex/convex'],
    skipFile: /\.test\.ts$/,
    pattern: /\?\?\s*'[^']+'/g,
    fix: 'Name the default once as a constant in the contract file and reuse it.',
  },
];

const omittedDirectory =
  /^(?:node_modules|dist|_generated|generated(?:-.+)?|locales)$/;
const sourceFile = /\.(?:ts|tsx)$/;

function isOmittedDirectory(directoryName) {
  return omittedDirectory.test(directoryName);
}

function filesUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory())
      return isOmittedDirectory(entry.name) ? [] : filesUnder(path);

    return sourceFile.test(entry.name) && !entry.name.endsWith('.d.ts')
      ? [path]
      : [];
  });
}

function countRule(rule, sourceText) {
  if (rule.onlySource !== undefined && !rule.onlySource.test(sourceText))
    return 0;

  return [...sourceText.matchAll(rule.pattern)].length;
}

function inventory() {
  const sites = {};
  const sourceCache = new Map();

  for (const rule of RULES)
    for (const root of rule.roots)
      for (const path of filesUnder(join(repository, root))) {
        if (rule.skipFile?.test(path)) continue;
        if (!sourceCache.has(path))
          sourceCache.set(path, readFileSync(path, 'utf8'));
        const count = countRule(rule, sourceCache.get(path));

        if (count > 0)
          sites[`${rule.name}|${relative(repository, path)}`] = count;
      }

  return sites;
}

function ratchet(current, baseline) {
  return Object.entries(current)
    .filter(([site, count]) => count > (baseline[site] ?? 0))
    .map(([site, count]) => ({ site, count, baseline: baseline[site] ?? 0 }));
}

function totals(sites) {
  const byRule = {};

  for (const [site, count] of Object.entries(sites)) {
    const ruleName = site.split('|')[0];

    byRule[ruleName] = (byRule[ruleName] ?? 0) + count;
  }

  return byRule;
}

function selfTest() {
  const [explicitAny, enumRule, jsdocBlock, undefinedCheck, inlineDefault] =
    RULES;
  const isDefinedImport = "import { isDefined } from 'twenty-shared/utils';";

  assert.equal(
    countRule(
      undefinedCheck,
      `${isDefinedImport} a !== undefined; b === undefined; isDefined(c);`,
    ),
    2,
  );
  assert.equal(
    countRule(undefinedCheck, 'a !== undefined; b === undefined;'),
    0,
  );

  assert.equal(
    countRule(
      explicitAny,
      'const a: any = 1; b as any; c<any>(); d: any[]; many; company',
    ),
    4,
  );
  assert.equal(countRule(explicitAny, 'const anything: unknown = company;'), 0);
  assert.equal(
    countRule(
      enumRule,
      "export enum A { B }\n  const enum C { D }\nconst enumerable = 'enum x';",
    ),
    2,
  );
  assert.equal(countRule(jsdocBlock, '/** doc */ /* plain */ // line'), 1);
  assert.equal(
    countRule(inlineDefault, "a ?? 'open'; b ?? ''; c ?? DEFAULT; d ?? 'x'"),
    2,
  );
  assert.equal(ratchet({ old: 1 }, { old: 2 }).length, 0);
  assert.equal(ratchet({ fresh: 1 }, { old: 2 }).length, 1);
  assert.equal(ratchet({ old: 3 }, { old: 2 }).length, 1);

  for (const directoryName of [
    'node_modules',
    'dist',
    'locales',
    'generated',
    '_generated',
    'generated-metadata',
    'generated-admin',
  ])
    assert.equal(isOmittedDirectory(directoryName), true);

  for (const directoryName of [
    'generate',
    'general',
    'graphql-type-generators',
    'ai-generate-text',
  ])
    assert.equal(isOmittedDirectory(directoryName), false);

  console.log(
    'PASS: 21 style-debt counting, directory-omission, and ratchet controls.',
  );
}

if (argumentsList.includes('--self-test')) selfTest();

const sites = inventory();

if (argumentsList.includes('--record-baseline')) {
  writeFileSync(
    baselinePath,
    `${JSON.stringify({ totals: totals(sites), sites }, null, 2)}\n`,
  );
  console.log(`Recorded ${Object.keys(sites).length} sites.`, totals(sites));
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const regressions = ratchet(sites, baseline.sites);

if (regressions.length > 0) {
  for (const { site, count, baseline: allowed } of regressions) {
    const [ruleName, path] = site.split('|');
    const rule = RULES.find((candidate) => candidate.name === ruleName);

    console.error(`${path}: ${ruleName} ${count} > ${allowed}. ${rule.fix}`);
  }
  console.error(
    `FAIL: ${regressions.length} site(s) add style debt. Existing uses are grandfathered, new ones are not. If you only moved or renamed a file, run this script with --record-baseline.`,
  );
  process.exit(1);
}

const current = totals(sites);
const improved = Object.entries(baseline.totals).filter(
  ([ruleName, total]) => (current[ruleName] ?? 0) < total,
);

console.log('PASS: no new style debt.', current);

if (improved.length > 0)
  console.log(
    'Debt went down. Lock it in: bun tools/migration/check-style-debt.mjs --record-baseline',
  );
