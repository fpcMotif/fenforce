import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const argumentsList = process.argv.slice(2);
const value = (name, fallback) =>
  argumentsList
    .find((argument) => argument.startsWith(`${name}=`))
    ?.slice(name.length + 1) ?? fallback;
const artifactDirectory = dirname(fileURLToPath(import.meta.url));
const repository = realpathSync(resolve(value('--repo', process.cwd())));
const baselinePath = resolve(
  value('--baseline', join(artifactDirectory, 'style-debt-baseline.json')),
);
const reportPath = value('--report', undefined);
const sourceRoot = resolve(repository, 'packages/twenty-front/src');
const typescript = createRequire(join(repository, 'package.json'))(
  'typescript',
);
const omittedDirectory =
  /^(node_modules|__tests__|__mocks__|__stories__|tests|test|\.git|\.vitest)$/;
const omittedFile =
  /(?:\.(?:test|spec|stories|d)\.[cm]?[jt]sx?$|\/setupTests\.)/;
const pathInRepository = (path) =>
  relative(repository, path).split(sep).join('/');

for (const argument of argumentsList) {
  assert(
    /^(--repo=|--baseline=|--report=|--record-baseline$|--self-test$)/.test(
      argument,
    ),
    `Unknown argument ${argument}`,
  );
}

function tsxFilesUnder(directory) {
  assert(existsSync(directory), `Missing source root ${directory}`);
  assert.equal(
    realpathSync(directory),
    directory,
    `Source-root symlink requires review: ${directory}`,
  );
  if (statSync(directory).isFile()) {
    return directory.endsWith('.tsx') && !omittedFile.test(directory)
      ? [directory]
      : [];
  }
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      assert(
        !entry.isSymbolicLink(),
        `Source-tree symlink requires review: ${path}`,
      );
      if (entry.isDirectory()) {
        return omittedDirectory.test(entry.name) ? [] : tsxFilesUnder(path);
      }
      return entry.isFile() && path.endsWith('.tsx') && !omittedFile.test(path)
        ? [path]
        : [];
    })
    .sort();
}

function countStyledDefinitions(path, sourceText = readFileSync(path, 'utf8')) {
  const source = typescript.createSourceFile(
    path,
    sourceText,
    typescript.ScriptTarget.Latest,
    true,
    typescript.ScriptKind.TSX,
  );
  let count = 0;
  const visit = (node) => {
    if (
      typescript.isPropertyAccessExpression(node) &&
      typescript.isIdentifier(node.expression) &&
      node.expression.text === 'styled'
    ) {
      count += 1;
    } else if (
      typescript.isCallExpression(node) &&
      typescript.isIdentifier(node.expression) &&
      node.expression.text === 'styled'
    ) {
      count += 1;
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return count;
}

function inventoryStyledFiles(rootDirectory = sourceRoot) {
  const allFiles = tsxFilesUnder(rootDirectory);
  const files = {};
  let totalDefinitions = 0;
  for (const path of allFiles) {
    const count = countStyledDefinitions(path);
    if (count > 0) {
      files[pathInRepository(path)] = count;
      totalDefinitions += count;
    }
  }
  const sortedFiles = Object.fromEntries(
    Object.entries(files).sort(([left], [right]) => left.localeCompare(right)),
  );
  return {
    scannedFiles: allFiles.length,
    totalStyledFiles: Object.keys(sortedFiles).length,
    totalDefinitions,
    files: sortedFiles,
  };
}

function ratchet(current, baseline) {
  return Object.entries(current)
    .filter(([file, count]) => count > (baseline[file] ?? 0))
    .map(([file, count]) => ({
      file,
      baseline: baseline[file] ?? 0,
      current: count,
    }));
}

function selfTest() {
  const sampleFile = resolve(repository, 'virtual/SampleComponent.tsx');
  assert.equal(
    countStyledDefinitions(
      sampleFile,
      `
        import { styled } from '@linaria/react';
        const StyledBox = styled.div\`display: flex;\`;
        const StyledCard = styled(Card)\`padding: 8px;\`;
        // styled.span in a comment must not count
        const label = 'styled.div and styled(Button) in a string must not count';
      `,
    ),
    2,
  );
  assert.equal(
    countStyledDefinitions(
      sampleFile,
      `
        import clsx from 'clsx';
        import styles from './SampleComponent.module.css';
        export const SampleComponent = () => <div className={clsx(styles.root)} />;
      `,
    ),
    0,
  );
  assert.deepEqual(ratchet({ 'a.tsx': 1 }, { 'a.tsx': 2 }), []);
  assert.deepEqual(ratchet({}, { 'a.tsx': 2 }), []);
  assert.deepEqual(ratchet({ 'a.tsx': 2 }, { 'a.tsx': 2 }), []);
  const addedFile = ratchet({ 'a.tsx': 2, 'new.tsx': 1 }, { 'a.tsx': 2 });
  assert.equal(addedFile.length, 1);
  assert.equal(addedFile[0].file, 'new.tsx');
  assert.equal(addedFile[0].baseline, 0);
  assert.equal(addedFile[0].current, 1);
  const increasedFile = ratchet({ 'a.tsx': 3 }, { 'a.tsx': 2 });
  assert.equal(increasedFile.length, 1);
  assert.equal(increasedFile[0].file, 'a.tsx');
  assert.equal(increasedFile[0].baseline, 2);
  assert.equal(increasedFile[0].current, 3);
  console.log(
    'PASS: 7 style-debt AST and ratchet controls (rejects new/increased styled TSX files, accepts reductions).',
  );
}

if (argumentsList.includes('--self-test')) {
  selfTest();
}

const inventory = inventoryStyledFiles();

if (argumentsList.includes('--record-baseline')) {
  const sourceRevision = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: repository,
    encoding: 'utf8',
  }).trim();
  writeFileSync(
    baselinePath,
    JSON.stringify(
      {
        schemaVersion: 1,
        sourceRevision,
        totalStyledFiles: inventory.totalStyledFiles,
        totalDefinitions: inventory.totalDefinitions,
        files: inventory.files,
      },
      null,
      2,
    ) + '\n',
  );
}

assert(
  existsSync(baselinePath),
  `Missing style-debt baseline at ${baselinePath}. Run with --record-baseline to generate it.`,
);
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
assert.equal(baseline.schemaVersion, 1);
const regressions = ratchet(inventory.files, baseline.files);
const report = {
  schemaVersion: 1,
  scannedFiles: inventory.scannedFiles,
  baselineStyledFiles: baseline.totalStyledFiles,
  currentStyledFiles: inventory.totalStyledFiles,
  baselineDefinitions: baseline.totalDefinitions,
  currentDefinitions: inventory.totalDefinitions,
  regressions,
};

if (reportPath) {
  const reportDestination = resolve(reportPath);
  writeFileSync(reportDestination, JSON.stringify(report, null, 2) + '\n');
}

console.log(JSON.stringify(report, null, 2));
if (regressions.length > 0) {
  console.error(
    `FAIL: ${regressions.length} styled TSX file regression(s) detected. Use twenty-ui primitives and CSS Modules instead of styled.* or styled(...).`,
  );
  process.exitCode = 1;
}
