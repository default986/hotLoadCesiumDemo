#!/usr/bin/env node
'use strict';

const { spawn, spawnSync } = require('child_process');
const path = require('path');
const fs   = require('fs');

const ROOT   = __dirname;
const SERVER = path.join(ROOT, 'server');
const DEMO   = path.join(ROOT, 'demo');
const isWin  = process.platform === 'win32';
const NPX    = isWin ? 'npx.cmd' : 'npx';
const NODE   = process.execPath;

const CYAN    = '\x1b[36m';
const MAGENTA = '\x1b[35m';
const RESET   = '\x1b[0m';

function tag(label, colour) { return `${colour}[${label}]${RESET}`; }

// Always wipe dist/ before rebuilding so stale compiled files never run
const distDir = path.join(SERVER, 'dist');
if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
  console.log(`${tag('SERVER', CYAN)} Cleared stale dist/`);
}

console.log(`${tag('SERVER', CYAN)} Building TypeScript...`);
const build = spawnSync(NPX, ['tsc'], { cwd: SERVER, stdio: 'inherit', shell: false });
if (build.error || build.status !== 0) {
  console.error(`${tag('SERVER', CYAN)} Build failed. Run: cd server && npx tsc`);
  process.exit(1);
}
console.log(`${tag('SERVER', CYAN)} Build OK\n`);

function spawnWithPrefix(label, colour, exe, args, cwd) {
  const proc = spawn(exe, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
  const print = (fn, buf) => buf.toString().split('\n').filter(l => l.trim())
    .forEach(line => fn(`${tag(label, colour)} ${line}`));
  proc.stdout.on('data', buf => print(console.log,   buf));
  proc.stderr.on('data', buf => print(console.error, buf));
  proc.on('close', code => console.log(`${tag(label, colour)} exited (${code})`));
  proc.on('error', err  => console.error(`${tag(label, colour)} error: ${err.message}`));
  return proc;
}

console.log('\n  Cesium server  ->  http://localhost:8080');
console.log('  Demo app       ->  http://localhost:3000');
console.log('  Ctrl+C to stop\n');

const serverProc = spawnWithPrefix('SERVER', CYAN,    NODE, ['dist/server.js'],         SERVER);
const demoProc   = spawnWithPrefix('DEMO',   MAGENTA, NPX,  ['vite', '--port', '3000'], DEMO);

function shutdown() { serverProc.kill(); demoProc.kill(); process.exit(0); }
process.on('SIGINT',  shutdown);
process.on('SIGTERM', shutdown);
