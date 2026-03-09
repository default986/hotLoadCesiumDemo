#!/usr/bin/env node
/**
 * server/scripts/copy-cesium.js
 *
 * Copies the Cesium build output from server/node_modules into server/public/cesium/.
 * Called automatically by install.js after `npm install` runs inside /server.
 *
 * Because install.js runs `npm install` directly inside /server first,
 * cesium is guaranteed to be in server/node_modules — no workspace hoisting.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

// This script lives at server/scripts/copy-cesium.js
// So __dirname = <repo>/server/scripts
const SERVER_DIR = path.resolve(__dirname, '..');
const SRC        = path.join(SERVER_DIR, 'node_modules', 'cesium', 'Build', 'Cesium');
const DEST       = path.join(SERVER_DIR, 'public', 'cesium');

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(bytes) {
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1048576)     return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function dirStats(dir) {
  let count = 0, size = 0;
  if (!fs.existsSync(dir)) return { count, size };
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else { count++; try { size += fs.statSync(full).size; } catch {} }
    }
  })(dir);
  return { count, size };
}

function copyDir(src, dest, label) {
  if (!fs.existsSync(src)) { console.log(`  ⚠  ${label} not found in build output — skipping`); return; }
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
  const { count, size } = dirStats(dest);
  console.log(`  ✓  ${label.padEnd(14)} ${String(count).padStart(4)} files   ${fmt(size)}`);
}

function copyFile(src, dest, label) {
  if (!fs.existsSync(src)) { console.log(`  ⚠  ${label} not found — skipping`); return; }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  const size = fs.statSync(dest).size;
  console.log(`  ✓  ${label.padEnd(14)}    1 file    ${fmt(size)}`);
}

// ── Validate ──────────────────────────────────────────────────────────────────

if (!fs.existsSync(SRC)) {
  console.error('\n  ❌  Cesium build output not found at:');
  console.error('     ', SRC);
  console.error('\n  This means `npm install` inside /server has not completed yet.');
  console.error('  Run from the repo root:  node install.js\n');
  process.exit(1);
}

// ── Copy ──────────────────────────────────────────────────────────────────────

let version = 'unknown';
try {
  version = JSON.parse(
    fs.readFileSync(path.join(SERVER_DIR, 'node_modules', 'cesium', 'package.json'), 'utf8')
  ).version;
} catch {}

console.log(`\n  Copying Cesium ${version} -> server/public/cesium/\n`);

if (fs.existsSync(DEST)) {
  fs.rmSync(DEST, { recursive: true, force: true });
}

copyFile(path.join(SRC, 'Cesium.js'),     path.join(DEST, 'Cesium.js'),     'Cesium.js');
// Source map is optional — newer Cesium versions don't ship it
if (fs.existsSync(path.join(SRC, 'Cesium.js.map'))) {
  copyFile(path.join(SRC, 'Cesium.js.map'), path.join(DEST, 'Cesium.js.map'), 'Cesium.js.map');
}
copyDir (path.join(SRC, 'Workers'),       path.join(DEST, 'Workers'),       'Workers/');
copyDir (path.join(SRC, 'Assets'),        path.join(DEST, 'Assets'),        'Assets/');
copyDir (path.join(SRC, 'Widgets'),       path.join(DEST, 'Widgets'),       'Widgets/');
copyFile(
  path.join(SERVER_DIR, 'node_modules', 'cesium', 'package.json'),
  path.join(DEST, 'package.json'),
  'package.json'
);

const total = dirStats(DEST);
console.log(`\n  Total: ${fmt(total.size)} copied to server/public/cesium/\n`);
