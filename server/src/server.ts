import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import path from 'path';
import fs from 'fs';

const PORT       = Number(process.env.PORT ?? 8080);
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const CESIUM_DIR = path.join(PUBLIC_DIR, 'cesium');

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '*').split(',').map(s => s.trim());

const app = express();

// ── CORS ──────────────────────────────────────────────────────────────────────
app.use((_req: Request, res: Response, next: NextFunction) => {
  const origin = _req.headers.origin ?? '';
  if (ALLOWED_ORIGINS.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
  if (_req.method === 'OPTIONS') { res.sendStatus(204); return; }
  next();
});

// ── Compression ───────────────────────────────────────────────────────────────
app.use(compression({
  level: 6, threshold: 10_240,
  filter: (req: Request, res: Response) => {
    if (/\.(js|css|json|svg|xml)$/i.test(req.url ?? '')) return true;
    return compression.filter(req, res);
  },
}));

// ── Cache-Control ─────────────────────────────────────────────────────────────
app.use('/cesium', (req: Request, res: Response, next: NextFunction) => {
  const u = req.url;
  if (u === '/cesium-esm.js')
    res.setHeader('Cache-Control', 'no-store');  // shim is generated, never cache
  else if (/^\/Cesium\.js$/.test(u))
    res.setHeader('Cache-Control', 'public, max-age=86400, must-revalidate');
  else if (u.startsWith('/Workers/') || u.startsWith('/Assets/'))
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  else if (u.startsWith('/Widgets/'))
    res.setHeader('Cache-Control', 'public, max-age=86400, must-revalidate');
  else
    res.setHeader('Cache-Control', 'public, max-age=3600');
  next();
});

// ── ESM shim for Cesium.js ────────────────────────────────────────────────────
// Cesium's Build/Cesium/Cesium.js is a UMD bundle. When loaded via import()
// in a browser ES module context, the UMD factory's `this` is undefined
// (strict mode), so window.Cesium never gets set and mod exports are empty.
//
// The solution: serve a tiny ES module at /cesium/cesium-esm.js that loads
// the UMD file the old-fashioned way (dynamic <script> tag, which runs in
// the regular global scope where `this === window`), waits for it, then
// re-exports window.Cesium as the default export.
//
// The client imports /cesium/cesium-esm.js instead of /cesium/Cesium.js.
app.get('/cesium/cesium-esm.js', (req: Request, res: Response) => {
  const port   = PORT;
  const origin = `${req.protocol}://${req.hostname}:${port}`;

  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`
// cesium-esm.js — auto-generated ES module shim for Cesium UMD bundle
// Loads Cesium.js via <script> (which correctly sets window.Cesium),
// then re-exports the API so it can be used with import().

const CESIUM_JS_URL   = '${origin}/cesium/Cesium.js';
const CESIUM_BASE_URL = '${origin}/cesium/';

export default await new Promise((resolve, reject) => {
  // Set CESIUM_BASE_URL before the script loads so Workers/Assets resolve correctly
  window.CESIUM_BASE_URL = CESIUM_BASE_URL;

  const script  = document.createElement('script');
  script.src    = CESIUM_JS_URL;
  script.async  = false;  // preserve execution order

  script.onload = () => {
    if (window.Cesium && typeof window.Cesium.buildModuleUrl === 'function') {
      resolve(window.Cesium);
    } else {
      reject(new Error('Cesium script loaded but window.Cesium is not defined'));
    }
  };

  script.onerror = (e) => {
    reject(new Error('Failed to load Cesium.js: ' + CESIUM_JS_URL));
  };

  document.head.appendChild(script);
});
`.trim());
});

// ── Static files ──────────────────────────────────────────────────────────────
app.use('/cesium', express.static(CESIUM_DIR, {
  etag: true, lastModified: true, index: false, dotfiles: 'ignore',
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.js'))   res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    if (filePath.endsWith('.css'))  res.setHeader('Content-Type', 'text/css; charset=utf-8');
    if (filePath.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm');
  },
}));

// ── Health probe ──────────────────────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
  const checks: Record<string, boolean> = {
    'Cesium.js': fs.existsSync(path.join(CESIUM_DIR, 'Cesium.js')),
    'Workers/':  fs.existsSync(path.join(CESIUM_DIR, 'Workers')),
    'Assets/':   fs.existsSync(path.join(CESIUM_DIR, 'Assets')),
    'Widgets/':  fs.existsSync(path.join(CESIUM_DIR, 'Widgets')),
  };
  const ok = Object.values(checks).every(Boolean);
  res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', checks });
});

// ── Bundle info ───────────────────────────────────────────────────────────────
app.get('/bundle-info', (_req: Request, res: Response) => {
  let version = 'unknown', sizeKb = 0;
  try { version = JSON.parse(fs.readFileSync(path.join(CESIUM_DIR, 'package.json'), 'utf8')).version; } catch {}
  try { sizeKb = Math.round(fs.statSync(path.join(CESIUM_DIR, 'Cesium.js')).size / 1024); } catch {}
  res.json({ cesiumVersion: version, cesiumJsSizeKb: sizeKb });
});

app.listen(PORT, () => {
  const cesiumExists = fs.existsSync(path.join(CESIUM_DIR, 'Cesium.js'));
  console.log(`  ESM shim     -> http://localhost:${PORT}/cesium/cesium-esm.js`);
  console.log(`  Cesium.js    -> http://localhost:${PORT}/cesium/Cesium.js`);
  console.log(`  Health       -> http://localhost:${PORT}/health`);
  console.log(`  Cesium found -> ${cesiumExists}`);
  console.log(`  CORS         -> ${ALLOWED_ORIGINS.join(', ')}\n`);
  if (!cesiumExists) {
    console.warn('  WARNING: Cesium.js not found! Run: node install.js\n');
  }
});

export default app;
