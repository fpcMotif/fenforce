import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RESULTS = path.join(ROOT, 'test-results');

type ProbeResult = {
  readonly exitCode: number;
  readonly output: string;
};

const runTsc = (tsconfigPath: string): ProbeResult => {
  const result = spawnSync(
    path.join(ROOT, 'node_modules/.bin/tsc'),
    ['--project', tsconfigPath, '--noEmit'],
    { cwd: ROOT, encoding: 'utf-8', timeout: 30_000 },
  );

  return {
    exitCode: result.status ?? 1,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
};

await mkdir(RESULTS, { recursive: true });

const directory = await mkdtemp(path.join(RESULTS, 'effect-diagnostics-'));

const cases = [
  {
    label: 'floating',
    source: 'import { Effect } from "effect";\nEffect.log("forgotten");\n',
    shouldFail: true,
  },
  {
    label: 'retained',
    source:
      'import { Effect } from "effect";\nexport const diagnosticProbe = Effect.log("retained");\n',
    shouldFail: false,
  },
] as const;

const evidence: { label: string; exitCode: number; output: string }[] = [];

try {
  const probeTsconfig = path.join(directory, 'tsconfig.json');

  await writeFile(
    probeTsconfig,
    JSON.stringify({ extends: '../../tsconfig.json', include: ['probe.ts'] }),
  );

  for (const sample of cases) {
    await writeFile(path.join(directory, 'probe.ts'), sample.source);

    const result = runTsc(probeTsconfig);

    evidence.push({
      label: sample.label,
      exitCode: result.exitCode,
      output: result.output,
    });

    if (sample.shouldFail) {
      assert.notEqual(
        result.exitCode,
        0,
        'Compiler accepted an unexecuted Effect',
      );
      assert.match(
        result.output,
        /probe\.ts.*TS377001/u,
        'Missing the expected floatingEffect diagnostic',
      );
    } else {
      assert.equal(result.exitCode, 0, result.output);
      assert.equal(
        result.output.trim(),
        '',
        'Positive control emitted unexpected diagnostics',
      );
    }
  }

  console.log(
    'PASS: compiler rejects a floating Effect and accepts the retained Effect',
  );
} finally {
  await writeFile(
    path.join(RESULTS, 'effect-tooling.json'),
    JSON.stringify(evidence, null, 2),
  );
  await rm(directory, { recursive: true, force: true });
}
