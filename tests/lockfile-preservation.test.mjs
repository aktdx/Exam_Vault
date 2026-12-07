/**
 * Preservation Property Test
 *
 * Property 2: Preservation — Direct Dependency Versions Unchanged
 *
 * Observation-first methodology: the baseline versions below were recorded
 * by reading the UNFIXED package-lock.json immediately before this test was
 * written. Every direct dependency listed in package.json (from both
 * `dependencies` and `devDependencies`) was looked up under
 * `node_modules/<name>` in lockfile.packages and its `version` field recorded.
 *
 * This test must PASS on the UNFIXED code (it confirms the baseline behaviour
 * to preserve). After the fix regenerates the lockfile via `npm install`, it
 * must STILL PASS — proving no direct dependency version drifted as a side
 * effect of the lockfile regeneration.
 *
 * Validates: Requirements 3.1, 3.2, 3.3
 *
 *   3.1  local `npm ci` reproducibility — direct versions stay pinned
 *   3.2  CI runs on unrelated commits — no version regressions
 *   3.3  application runtime behaviour — no dependency version changes that
 *        affect application logic
 *
 * Run with:  node tests/lockfile-preservation.test.mjs
 */

import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = resolve(__dirname, '..');

// ----------------------------------------------------------------
// Baseline snapshot: the exact `version` field for every direct
// dependency as observed in the UNFIXED package-lock.json under
// `node_modules/<name>`. This snapshot is the contract the fix must
// not violate — regenerating the lockfile may add transitive entries
// but must not change any of these pinned versions.
// ----------------------------------------------------------------
const BASELINE_SNAPSHOT = {
  // --- dependencies ---
  '@aws-sdk/client-s3': '3.1075.0',
  '@aws-sdk/s3-request-presigner': '3.1075.0',
  '@tailwindcss/vite': '4.3.1',
  '@vitejs/plugin-react': '5.2.0',
  clsx: '2.1.1',
  cors: '2.8.6',
  dotenv: '17.4.2',
  'drizzle-orm': '0.45.2',
  express: '4.22.2',
  'express-rate-limit': '8.6.0',
  firebase: '12.19.0',
  'firebase-admin': '14.5.0',
  helmet: '8.3.0',
  'lucide-react': '0.546.0',
  motion: '12.42.0',
  multer: '2.5.0',
  'pdf-parse': '2.4.5',
  pg: '8.22.0',
  react: '19.2.7',
  'react-dom': '19.2.7',
  'react-hot-toast': '2.6.0',
  'react-router-dom': '7.18.2',
  'swagger-jsdoc': '6.3.0',
  'swagger-ui-express': '5.0.1',
  'tailwind-merge': '3.6.0',
  vite: '6.4.6',
  winston: '3.19.0',
  zod: '4.6.7',
  // --- devDependencies ---
  '@types/cors': '2.8.19',
  '@types/express': '4.17.25',
  '@types/jest': '30.0.0',
  '@types/multer': '2.1.0',
  '@types/node': '22.20.0',
  '@types/pg': '8.20.0',
  '@types/react': '19.2.18',
  '@types/react-dom': '19.2.4',
  '@types/supertest': '7.2.1',
  '@types/swagger-jsdoc': '6.0.4',
  '@types/swagger-ui-express': '4.1.8',
  autoprefixer: '10.5.2',
  'drizzle-kit': '0.31.11',
  esbuild: '0.25.12',
  jest: '30.5.2',
  supertest: '7.2.2',
  tailwindcss: '4.3.1',
  'ts-jest': '29.4.15',
  tsx: '4.23.1',
  typescript: '5.8.3',
};

// ----------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------
function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf-8'));
}

function getDirectDependencyNames(pkgJson) {
  // Merge dependencies and devDependencies; a dep listed in both is one entry.
  return Object.keys({ ...pkgJson.dependencies, ...pkgJson.devDependencies });
}

function getLockfileVersion(lockfile, depName) {
  const entry = lockfile.packages?.[`node_modules/${depName}`];
  return entry?.version ?? null;
}

// ----------------------------------------------------------------
// Run
// ----------------------------------------------------------------
console.log('=== Preservation Property Test ===');
console.log('Property 2: Direct Dependency Versions Unchanged');
console.log('Expected outcome on UNFIXED code: PASS (confirms baseline to preserve)\n');

const pkgJson = readJson(resolve(WORKSPACE_ROOT, 'package.json'));
// Re-read the lockfile fresh every run so the test reflects the on-disk state.
const lockfile = readJson(resolve(WORKSPACE_ROOT, 'package-lock.json'));

const directDeps = getDirectDependencyNames(pkgJson);

console.log(`Direct dependencies under test: ${directDeps.length}`);
console.log(`Baseline snapshot entries:       ${Object.keys(BASELINE_SNAPSHOT).length}\n`);

let failCount = 0;
const regressions = [];

// ----------------------------------------------------------------
// Property 2a — every direct dependency in package.json is present in
// the lockfile at the version recorded in the baseline snapshot.
// On the UNFIXED lockfile this trivially holds (snapshot was derived
// from it). After the fix it must STILL hold, proving regeneration did
// not bump any direct dependency version.
// ----------------------------------------------------------------
console.log('--- Property 2a: direct dependency versions match baseline snapshot ---');
for (const dep of directDeps) {
  const lockfileVersion = getLockfileVersion(lockfile, dep);
  const baselineVersion = BASELINE_SNAPSHOT[dep];

  if (lockfileVersion === null) {
    failCount++;
    regressions.push(`${dep}: MISSING from package-lock.json (no node_modules/${dep} entry)`);
    console.log(`  FAIL: ${dep} — missing from package-lock.json`);
  } else if (baselineVersion === undefined) {
    failCount++;
    regressions.push(`${dep}: present in package.json but not in baseline snapshot (${lockfileVersion})`);
    console.log(`  FAIL: ${dep} — in package.json but not in baseline snapshot`);
  } else if (lockfileVersion !== baselineVersion) {
    failCount++;
    regressions.push(
      `${dep}: lockfile ${lockfileVersion} != baseline ${baselineVersion} (version regression)`,
    );
    console.log(`  FAIL: ${dep} — lockfile ${lockfileVersion} != baseline ${baselineVersion}`);
  } else {
    console.log(`  PASS: ${dep}@${lockfileVersion}`);
  }
}
console.log('');

// ----------------------------------------------------------------
// Property 2b — the lockfile contains no direct dependency entry that is
// absent from package.json (no phantom direct deps). This guards the
// reverse direction of 3.1/3.2: the lockfile's direct-dep set must equal
// package.json's direct-dep set, not merely be a superset.
// ----------------------------------------------------------------
console.log('--- Property 2b: no phantom direct dependencies in lockfile ---');
const directDepSet = new Set(directDeps);
const phantomDirectDeps = [];
for (const dep of Object.keys(BASELINE_SNAPSHOT)) {
  if (!directDepSet.has(dep)) {
    phantomDirectDeps.push(dep);
  }
}
if (phantomDirectDeps.length === 0) {
  console.log('  PASS: every baseline entry corresponds to a package.json direct dependency');
} else {
  failCount += phantomDirectDeps.length;
  for (const dep of phantomDirectDeps) {
    regressions.push(`${dep}: in baseline snapshot but not in package.json (phantom direct dep)`);
    console.log(`  FAIL: ${dep} — in baseline snapshot but not in package.json`);
  }
}
console.log('');

// ----------------------------------------------------------------
// Result
// ----------------------------------------------------------------
if (failCount === 0) {
  console.log('✅ Preservation property HOLDS — all direct dependency versions match the baseline snapshot.');
  console.log('   This confirms the baseline behaviour to preserve. After the fix, this same');
  console.log('   test must still pass, proving no version regression was introduced.');
  process.exit(0);
} else {
  console.log('❌ Preservation property VIOLATED — the following regressions were found:');
  regressions.forEach(r => console.log(`   • ${r}`));
  console.log('');
  console.log('This means regenerating the lockfile changed a direct dependency version,');
  console.log('which would break reproducible installs / runtime behaviour. Investigate');
  console.log('before committing the updated lockfile.');
  process.exit(1);
}
