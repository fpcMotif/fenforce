import type { ChildProcess } from 'node:child_process';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Option, Schema } from 'effect';
import { contrastRatio } from '../src/domain/theme.ts';
import type { ThemePalette } from '../src/theme/palette.ts';
import { DARK_PALETTE, LIGHT_PALETTE } from '../src/theme/palette.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const RESULTS_PATH = path.join(ROOT_DIR, 'test-results', 'stylex-proof.json');
const LEGACY_CSS_LINES = 863;

const NODE_BUILTIN_IMPORT_RE =
  /(?:from\s*|import\s*\()\s*['"]node:|require\(\s*['"]node:/u;

const ManifestEntrySchema = Schema.Struct({
  file: Schema.String,
  isEntry: Schema.optional(Schema.Boolean),
  dynamicImports: Schema.optional(Schema.Array(Schema.String)),
  css: Schema.optional(Schema.Array(Schema.String)),
});

const ManifestSchema = Schema.Record(Schema.String, ManifestEntrySchema);

const measurePalette = (palette: ThemePalette) => ({
  textOnBg: contrastRatio(palette.text, palette.bg),
  textOnSurface: contrastRatio(palette.text, palette.surface),
  textMutedOnSurface: contrastRatio(palette.textMuted, palette.surface),
  accentContrast: contrastRatio(palette.accentContrast, palette.accent),
  borderUi: contrastRatio(palette.borderStrong, palette.surface),
  focusRingUi: contrastRatio(palette.focusRing, palette.surface),
});

const assertPaletteContrast = (label: string, palette: ThemePalette) => {
  const m = measurePalette(palette);

  const textMinimum = Math.min(
    m.textOnBg,
    m.textOnSurface,
    m.textMutedOnSurface,
    m.accentContrast,
  );

  const uiMinimum = Math.min(m.borderUi, m.focusRingUi);

  if (textMinimum < 4.5 || uiMinimum < 3) {
    throw new Error(`${label} contrast failed WCAG AA`);
  }

  return {
    textMinRatio: Number(textMinimum.toFixed(2)),
    uiMinRatio: Number(uiMinimum.toFixed(2)),
  };
};

const runTimedBuild = (): number => {
  const start = performance.now();

  const proc = spawnSync('bun', ['run', 'build'], {
    cwd: ROOT_DIR,
    stdio: 'pipe',
  });

  if (proc.status !== 0) {
    throw new Error(`Vite build failed: ${proc.stderr.toString('utf-8')}`);
  }

  return Math.round(performance.now() - start);
};

const summarizeCssFile = (filePath: string) => {
  const content = fs.readFileSync(filePath);
  const text = content.toString('utf-8');

  return {
    bytes: content.byteLength,
    gzipBytes: Bun.gzipSync(content).byteLength,
    lines: text.split('\n').length,
    hasThemeVars: text.includes(':root') || text.includes('--'),
  };
};

const inspectCss = () => {
  const assetsDir = path.join(DIST_DIR, 'assets');

  const cssFiles = fs
    .readdirSync(assetsDir)
    .filter((name) => name.endsWith('.css'));

  const summaries = cssFiles.map((name) =>
    summarizeCssFile(path.join(assetsDir, name)),
  );

  const totalBytes = summaries.reduce((sum, s) => sum + s.bytes, 0);
  const totalGzipBytes = summaries.reduce((sum, s) => sum + s.gzipBytes, 0);
  const totalLines = summaries.reduce((sum, s) => sum + s.lines, 0);
  const hasThemeVars = summaries.some((s) => s.hasThemeVars);

  if (
    cssFiles.length === 0 ||
    !hasThemeVars ||
    totalLines >= LEGACY_CSS_LINES
  ) {
    throw new Error(
      `CSS proof invalid (files=${String(cssFiles.length)}, lines=${String(totalLines)})`,
    );
  }

  return {
    files: cssFiles,
    bytes: totalBytes,
    gzipBytes: totalGzipBytes,
    lines: totalLines,
    legacyLines: LEGACY_CSS_LINES,
  };
};

const fileSizes = (relPath: string) => {
  const raw = fs.readFileSync(path.join(DIST_DIR, relPath));

  return {
    file: relPath,
    bytes: raw.byteLength,
    gzipBytes: Bun.gzipSync(raw).byteLength,
  };
};

const readManifest = () => {
  const manifestRaw = fs.readFileSync(
    path.join(DIST_DIR, '.vite', 'manifest.json'),
    'utf-8',
  );

  const manifestOpt = Schema.decodeUnknownOption(ManifestSchema)(
    JSON.parse(manifestRaw),
  );

  if (Option.isNone(manifestOpt)) {
    throw new Error('Failed to decode Vite manifest.json');
  }

  return manifestOpt.value;
};

const assertBrowserSafeAssets = (assetsDir: string) => {
  const jsFiles = fs
    .readdirSync(assetsDir)
    .filter((file) => file.endsWith('.js'));

  for (const jsName of jsFiles) {
    const code = fs.readFileSync(path.join(assetsDir, jsName), 'utf-8');

    if (NODE_BUILTIN_IMPORT_RE.test(code)) {
      throw new Error(`Unexpected Node builtin import in ${jsName}`);
    }
  }
};

const inspectJsChunks = () => {
  const manifest = readManifest();
  const entry = manifest['index.html'];

  if (entry === undefined) {
    throw new Error('Missing index.html entry in Vite manifest');
  }

  assertBrowserSafeAssets(path.join(DIST_DIR, 'assets'));

  const lazyKeys = entry.dynamicImports ?? [];

  const lazyChunks = lazyKeys
    .map((key) => manifest[key])
    .filter((item) => item !== undefined)
    .map((item) => fileSizes(item.file));

  if (lazyChunks.length < 2) {
    throw new Error('Expected at least 2 lazy route JS chunks');
  }

  return {
    entry: fileSizes(entry.file),
    lazyChunks,
  };
};

const allocateFreePort = async (): Promise<number> => {
  const srv = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: () => new Response(),
  });

  const { port } = srv;

  await srv.stop(true);

  if (port === undefined) {
    throw new Error('Failed to allocate port');
  }

  return port;
};

const waitForOk = async (url: string): Promise<Response> => {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const res = await fetch(url);

      if (res.ok) {
        return res;
      }
    } catch {
      await Bun.sleep(150);
    }

    await Bun.sleep(100);
  }

  throw new Error(`Timed out waiting for Vite dev server at ${url}`);
};

const assertDevHealthy = (
  responses: readonly Response[],
  cssText: string,
): void => {
  const failing = responses.find((res) => !res.ok);

  if (failing !== undefined) {
    throw new Error(`Dev server proof failed at ${failing.url}`);
  }

  if (cssText.length === 0) {
    throw new Error('Dev server StyleX proof returned empty CSS');
  }
};

const terminateProcessGroup = (server: ChildProcess): void => {
  if (server.pid === undefined) {
    server.kill('SIGTERM');

    return;
  }

  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    server.kill('SIGTERM');
  }
};

const fetchDevServerProof = async (baseUrl: string) => {
  const htmlRes = await waitForOk(`${baseUrl}/`);

  const moduleUrls = [
    '/src/main.ts',
    '/@id/virtual:stylex:css-only',
    '/src/theme/tokens.stylex.ts',
    '/src/pages/objects/companies-page.ts',
  ];

  const moduleResponses: Response[] = [];

  for (const url of moduleUrls) {
    moduleResponses.push(
      await fetch(`${baseUrl}${url}`, {
        signal: AbortSignal.timeout(10_000),
      }),
    );
  }

  const stylexCssRes = await fetch(`${baseUrl}/virtual:stylex.css`, {
    signal: AbortSignal.timeout(10_000),
  });

  const cssText = await stylexCssRes.text();

  assertDevHealthy([htmlRes, ...moduleResponses, stylexCssRes], cssText);

  return {
    htmlStatus: htmlRes.status,
    moduleStatuses: moduleResponses.map((res) => res.status),
    stylexCssStatus: stylexCssRes.status,
    stylexCssBytes: Buffer.byteLength(cssText, 'utf-8'),
  };
};

const verifyDevServer = async () => {
  const port = await allocateFreePort();
  const baseUrl = `http://127.0.0.1:${String(port)}`;

  const viteArgs = [
    'vite',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--strictPort',
  ];

  const args =
    process.env.__VARLOCK_RUN === '1'
      ? ['run', ...viteArgs]
      : ['run', 'varlock', 'run', '--', ...viteArgs];

  const server = spawn('bun', args, {
    cwd: ROOT_DIR,
    stdio: 'pipe',
    detached: true,
  });

  try {
    return await fetchDevServerProof(baseUrl);
  } finally {
    terminateProcessGroup(server);
  }
};

const readSourceFile = (rel: string): string =>
  fs.readFileSync(path.join(ROOT_DIR, rel), 'utf-8');

const verifySourceRules = () => {
  const filesToScan = [
    'src/kit/button.ts',
    'src/kit/input.ts',
    'src/kit/select.ts',
    'src/kit/switch.ts',
    'src/pages/objects/companies-page.ts',
  ];

  const contents = filesToScan.map(readSourceFile);
  const hasFocusVisible = contents.some((t) => t.includes(':focus-visible'));

  const hasLogicalInline = contents.some(
    (t) => t.includes('paddingInlineStart') || t.includes('marginInlineStart'),
  );

  if (!hasFocusVisible || !hasLogicalInline) {
    throw new Error('Missing logical CSS or focus-visible rules');
  }

  return { hasFocusVisible, hasLogicalInline };
};

const main = async () => {
  const light = assertPaletteContrast('LIGHT_PALETTE', LIGHT_PALETTE);
  const dark = assertPaletteContrast('DARK_PALETTE', DARK_PALETTE);
  const a11yRtl = verifySourceRules();

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.rmSync(path.join(ROOT_DIR, 'node_modules', '.vite'), {
    recursive: true,
    force: true,
  });

  const cleanBuildMs = runTimedBuild();
  const warmBuildMs = runTimedBuild();
  const css = inspectCss();
  const chunks = inspectJsChunks();
  const dev = await verifyDevServer();

  const report = {
    generatedAt: new Date().toISOString(),
    contrast: { light, dark },
    a11yRtl,
    buildMs: { clean: cleanBuildMs, warm: warmBuildMs },
    css,
    chunks,
    dev,
  };

  fs.mkdirSync(path.dirname(RESULTS_PATH), { recursive: true });
  fs.writeFileSync(RESULTS_PATH, `${JSON.stringify(report, null, 2)}\n`);
};

await main();
