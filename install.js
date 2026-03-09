#!/usr/bin/env node
/**
 * install.js
 * Run once after cloning: node install.js
 */

'use strict';

const { spawnSync } = require('child_process');
const path          = require('path');
const fs            = require('fs');

const ROOT   = __dirname;
const SERVER = path.join(ROOT, 'server');
const DEMO   = path.join(ROOT, 'demo');
const isWin  = process.platform === 'win32';

// On Windows, npm is npm.cmd — spawnSync needs the exact executable name.
const NPM = isWin ? 'npm.cmd' : 'npm';

function npmInstall(dir) {
  console.log(`\n  > npm install  (in ./${path.relative(ROOT, dir)})`);
  const result = spawnSync(NPM, ['install'], {
    cwd:   dir,
    stdio: 'inherit',
    shell: false,   // explicit executable name means no shell needed
  });
  if (result.error) {
    console.error(`\n  ERROR spawning npm in ${dir}:`, result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`\n  npm install failed in ${dir} (exit code ${result.status})`);
    process.exit(result.status ?? 1);
  }
}

// ── 1. Install server deps ────────────────────────────────────────────────────
console.log('\n━━━  Step 1 / 3 — installing server dependencies');
npmInstall(SERVER);

// ── 2. Install demo deps ──────────────────────────────────────────────────────
console.log('\n━━━  Step 2 / 3 — installing demo dependencies');
npmInstall(DEMO);

// ── 3. Copy Cesium build output ───────────────────────────────────────────────
console.log('\n━━━  Step 3 / 3 — copying Cesium files into server/public/cesium');
require(path.join(SERVER, 'scripts', 'copy-cesium.js'));

console.log('\n━━━  All done!');
console.log('     Start with:  node start.js\n');
