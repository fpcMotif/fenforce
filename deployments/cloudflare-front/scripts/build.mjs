import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const deploymentRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(deploymentRoot, '../..');
const stagedAssetsDir = resolve(deploymentRoot, 'dist-assets');

const runPackage = (name, argumentsList) => {
  console.log(`Building ${name}: ${argumentsList.join(' ')}`);
  execFileSync(process.execPath, ['--env-file=/dev/null', ...argumentsList], {
    cwd: resolve(root, 'packages', name),
    stdio: 'inherit',
  });
};

const stageAssets = () => {
  const twentyFrontOutDir = resolve(root, 'packages/twenty-front/build-convex');
  const fenforceWebOutDir = resolve(root, 'packages/fenforce-web/dist');
  const fenforceIndexFile = resolve(fenforceWebOutDir, 'index.html');
  const fenforceAssetsDir = resolve(fenforceWebOutDir, 'fenforce-assets');

  if (!existsSync(twentyFrontOutDir)) {
    throw new Error(`Missing twenty-front build output: ${twentyFrontOutDir}`);
  }
  if (!existsSync(fenforceIndexFile)) {
    throw new Error(`Missing fenforce-web index output: ${fenforceIndexFile}`);
  }

  rmSync(stagedAssetsDir, { recursive: true, force: true });
  mkdirSync(resolve(stagedAssetsDir, '_fenforce'), { recursive: true });

  // Stage twenty-front at root and isolate fenforce-web under /_fenforce/ and /fenforce-assets/.
  cpSync(twentyFrontOutDir, stagedAssetsDir, { recursive: true });
  cpSync(fenforceIndexFile, resolve(stagedAssetsDir, '_fenforce/index.html'));
  if (existsSync(fenforceAssetsDir)) {
    cpSync(fenforceAssetsDir, resolve(stagedAssetsDir, 'fenforce-assets'), {
      recursive: true,
    });
  }

  console.log(`Staged combined frontend assets into ${stagedAssetsDir}`);
};

runPackage('twenty-shared', ['node_modules/vite/bin/vite.js', 'build']);
runPackage('twenty-shared', [
  'node_modules/typescript/bin/tsc',
  '-p',
  'tsconfig.lib.json',
  '--moduleResolution',
  'bundler',
  '--declaration',
  '--emitDeclarationOnly',
  '--noEmit',
  'false',
  '--outDir',
  'dist',
  '--rootDir',
  'src',
]);
runPackage('twenty-shared', [
  'node_modules/tsc-alias/dist/bin/index.js',
  '-p',
  'tsconfig.lib.json',
  '--outDir',
  'dist',
]);
runPackage('twenty-ui', ['node_modules/vite/bin/vite.js', 'build']);
runPackage('twenty-front', ['run', 'build:convex']);
runPackage('fenforce-web', ['run', 'build']);
stageAssets();
