/**
 * demo/src/main.ts
 *
 * Full interactive demo. Single file for clarity.
 * Demonstrates lazy remote Cesium loading — Cesium is fetched only when
 * the user clicks "Load Cesium", never included in the Vite bundle.
 */

import { configureCesiumServer, loadCesium, resetCesiumLoader } from './CesiumLoader';
import type * as CesiumType from 'cesium';

// ── Inject styles ─────────────────────────────────────────────────────────────

document.head.insertAdjacentHTML('beforeend', `
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Syne:wght@700;800&display=swap" rel="stylesheet">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg:     #070b12; --s0: #0b1120; --s1: #0f1829;
    --border: #1a2540; --blue: #3b82f6; --cyan: #06b6d4;
    --green:  #22c55e; --yellow: #f59e0b; --red: #ef4444;
    --text:   #e2e8f0; --muted: #4a5a7a;
    --mono: 'JetBrains Mono', monospace;
    --sans: 'Syne', sans-serif;
  }
  html, body { height: 100%; background: var(--bg); color: var(--text); font-family: var(--sans); }
  #app { height: 100vh; display: grid; grid-template-columns: 340px 1fr; grid-template-rows: 52px 1fr; }

  /* Header */
  header {
    grid-column: 1/-1; display: flex; align-items: center; gap: 12px;
    padding: 0 20px; border-bottom: 1px solid var(--border); background: #080d18;
  }
  header h1 { font-size: 1rem; font-weight: 800; letter-spacing: -.02em; }
  header p  { font-size: .68rem; color: var(--muted); font-family: var(--mono); }
  #server-status { margin-left: auto; font-family: var(--mono); font-size: .7rem; }
  .st-checking { color: var(--muted); }
  .st-ok        { color: var(--green); }
  .st-fail      { color: var(--red); }
  .badge-lean {
    margin-left: 12px; padding: 3px 10px; border-radius: 99px;
    font-size: .68rem; font-family: var(--mono);
    border: 1px solid var(--green); color: var(--green);
  }

  /* Sidebar */
  aside {
    border-right: 1px solid var(--border); overflow-y: auto;
    display: flex; flex-direction: column; gap: 14px;
    padding: 14px; background: var(--s0);
  }
  .lbl { font-size: .62rem; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); margin-bottom: 2px; }
  .field { display: flex; flex-direction: column; gap: 3px; margin-bottom: 4px; }
  .field label { font-size: .72rem; color: var(--muted); }
  .field .hint { font-size: .63rem; color: var(--muted); font-family: var(--mono); }
  input {
    background: var(--bg); border: 1px solid var(--border); border-radius: 6px;
    padding: 7px 10px; color: var(--text); font-family: var(--mono); font-size: .75rem;
    outline: none; transition: border-color .15s; width: 100%;
  }
  input:focus { border-color: var(--blue); }
  .btn {
    width: 100%; padding: 9px 14px; border-radius: 7px; border: none;
    font-family: var(--sans); font-size: .82rem; font-weight: 700;
    cursor: pointer; transition: opacity .15s, transform .1s; margin-bottom: 6px;
  }
  .btn:active:not(:disabled) { transform: scale(.98); }
  .btn:disabled { opacity: .35; cursor: not-allowed; }
  .btn-primary { background: linear-gradient(135deg,var(--blue),var(--cyan)); color:#fff; }
  .btn-ghost { background: var(--s1); border: 1px solid var(--border); color: var(--text); }
  .btn-ghost:hover:not(:disabled) { border-color: var(--blue); color: var(--blue); }

  /* Status bar */
  .status-bar {
    display: flex; align-items: center; gap: 10px;
    padding: 9px 12px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--s1); font-size: .78rem;
  }
  .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .dot-idle    { background: var(--muted); }
  .dot-loading { background: var(--yellow); animation: pulse 1s infinite; }
  .dot-ready   { background: var(--green); }
  .dot-error   { background: var(--red); }
  @keyframes pulse { 0%,100%{opacity:1}50%{opacity:.25} }

  /* Metrics */
  .metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .metric { background: var(--s1); border: 1px solid var(--border); border-radius: 7px; padding: 10px; }
  .mval { font-size: 1.25rem; font-weight: 800; font-family: var(--mono); color: var(--cyan); line-height: 1; }
  .mlbl { font-size: .63rem; color: var(--muted); margin-top: 3px; }

  /* Log */
  .log {
    flex: 1; min-height: 80px; background: var(--bg);
    border: 1px solid var(--border); border-radius: 7px;
    padding: 10px; overflow-y: auto; font-family: var(--mono); font-size: .7rem; line-height: 1.7;
  }
  .lr { display: flex; gap: 8px; }
  .lt { color: var(--muted); flex-shrink: 0; }
  .lm-info { color: var(--text); } .lm-ok { color: var(--green); }
  .lm-warn { color: var(--yellow); } .lm-err { color: var(--red); }

  /* Code snippet */
  .code {
    background: #020508; border: 1px solid var(--border); border-radius: 7px;
    padding: 12px; font-family: var(--mono); font-size: .68rem; line-height: 1.75;
    overflow-x: auto; white-space: pre;
  }
  .ck{color:var(--muted)}.cw{color:#7dd3fc}.cf{color:#a78bfa}.cs{color:#86efac}

  /* Map panel */
  main { position: relative; overflow: hidden; }
  #map-area { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 55%,#0a1628,#020408); }

  /* Globe placeholder */
  .placeholder {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px;
  }
  .globe-ring {
    width: 200px; height: 200px; border-radius: 50%; border: 1px solid #1c2840;
    display: grid; place-items: center; position: relative; animation: spin 24s linear infinite;
  }
  .globe-ring::before {
    content:''; position:absolute; inset:22px; border-radius:50%; border:1px solid #1a2438;
  }
  .globe-core { font-size: 48px; position: relative; z-index: 1; }
  @keyframes spin { to{transform:rotate(360deg)} }
  .ph-text { text-align: center; font-size: .82rem; color: var(--muted); }
  .ph-text strong { display:block; font-size:1.1rem; font-weight:800; margin-bottom:6px; color:var(--text); }

  /* Cesium container */
  #cesium-container { display: none; position: absolute; inset: 0; }

  /* Loading overlay */
  .overlay {
    display: none; position: absolute; inset: 0;
    background: rgba(7,11,18,.82); backdrop-filter: blur(6px); z-index: 20;
    flex-direction: column; align-items: center; justify-content: center; gap: 16px;
  }
  .overlay.show { display: flex; }
  .spinner {
    width: 44px; height: 44px; border: 3px solid var(--border);
    border-top-color: var(--blue); border-radius: 50%; animation: spin .7s linear infinite;
  }
  .ov-text { font-size: .82rem; color: var(--muted); font-family: var(--mono); }
</style>
`);

// ── Build DOM ─────────────────────────────────────────────────────────────────

document.getElementById('app')!.innerHTML = `
<header>
  <span style="font-size:22px">🌍</span>
  <div>
    <h1>Lazy Cesium Loader</h1>
    <p>Dynamic remote ESM · on-prem safe · zero bundle cost</p>
  </div>
  <div id="server-status" class="st-checking">● checking server…</div>
  <span class="badge-lean">bundle: 0 KB Cesium</span>
</header>

<aside>
  <div>
    <p class="lbl">Server Config</p>
    <div class="field">
      <label>Server URL</label>
      <input id="inp-server" value="http://localhost:8080" />
      <span class="hint">Direct to Cesium server — keeps UMD bundle untransformed</span>
    </div>
    <div class="field">
      <label>Module path</label>
      <input id="inp-module" value="/cesium/cesium-esm.js" />
    </div>
    <div class="field">
      <label>Assets path</label>
      <input id="inp-assets" value="/cesium" />
    </div>
  </div>

  <div>
    <p class="lbl">Controls</p>
    <button id="btn-load"  class="btn btn-primary">⚡ Load Cesium remotely</button>
    <button id="btn-fly"   class="btn btn-ghost" disabled>🗺 Fly to New York</button>
    <button id="btn-reset" class="btn btn-ghost">↺ Reset cache</button>
  </div>

  <div>
    <p class="lbl">Status</p>
    <div class="status-bar">
      <div id="dot" class="dot dot-idle"></div>
      <span id="status-text">Idle — Cesium not loaded</span>
    </div>
  </div>

  <div>
    <p class="lbl">Performance</p>
    <div class="metrics">
      <div class="metric"><div id="m-load"   class="mval">—</div><div class="mlbl">Load time ms</div></div>
      <div class="metric"><div id="m-cache"  class="mval">—</div><div class="mlbl">Cache hit ms</div></div>
      <div class="metric"><div class="mval" style="color:var(--green)">~0</div><div class="mlbl">Bundle KB</div></div>
      <div class="metric"><div id="m-reqs"   class="mval">0</div><div class="mlbl">Fetches</div></div>
    </div>
  </div>

  <div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:4px">
    <p class="lbl">Event log</p>
    <div id="log" class="log"></div>
  </div>

  <div>
    <p class="lbl">Usage in your code</p>
    <div class="code"><span class="ck">// once at startup</span>
<span class="cf">configureCesiumServer</span>({ serverUrl: <span class="cs">"https://gis.corp.local"</span> });

<span class="ck">// loads only when called, cached after</span>
<span class="cw">const</span> Cesium = <span class="cw">await</span> <span class="cf">loadCesium</span>();
<span class="cw">new</span> Cesium.<span class="cf">Viewer</span>(<span class="cs">"container"</span>);</div>
  </div>
</aside>

<main>
  <div id="map-area">
    <div id="placeholder" class="placeholder">
      <div class="globe-ring"><div class="globe-core">🌐</div></div>
      <div class="ph-text">
        <strong>3D Globe Ready</strong>
        Cesium has not been loaded yet.<br/>Configure server URL and click Load
      </div>
    </div>
    <div id="cesium-container"></div>
    <div id="overlay" class="overlay">
      <div class="spinner"></div>
      <p class="ov-text">Fetching Cesium from on-prem server…</p>
    </div>
  </div>
</main>
`;

// ── Helpers ───────────────────────────────────────────────────────────────────

function log(msg: string, type: 'info' | 'ok' | 'warn' | 'err' = 'info') {
  const el = document.getElementById('log')!;
  const ts = new Date().toLocaleTimeString('en-US', { hour12: false });
  const row = document.createElement('div');
  row.className = 'lr';
  row.innerHTML = `<span class="lt">${ts}</span><span class="lm-${type}">${msg}</span>`;
  el.appendChild(row);
  el.scrollTop = el.scrollHeight;
}

function setStatus(s: 'idle'|'loading'|'ready'|'error', text: string) {
  document.getElementById('dot')!.className = `dot dot-${s}`;
  document.getElementById('status-text')!.textContent = text;
}

function metric(id: string, val: string) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ── Server health check ───────────────────────────────────────────────────────

async function checkHealth() {
  const el = document.getElementById('server-status')!;
  try {
    const r = await fetch('/health', { signal: AbortSignal.timeout(3000) });
    const d = await r.json();
    if (d.status === 'ok') {
      el.className = 'st-ok';
      el.textContent = '● server online';
      log('Server health check passed', 'ok');
    } else {
      el.className = 'st-fail';
      el.textContent = '● server degraded';
      log('Server is running but Cesium files are missing. Run: node install.js', 'warn');
    }
  } catch {
    el.className = 'st-fail';
    el.textContent = '● server offline';
    log('Cannot reach Cesium server — make sure node start.js is running', 'warn');
  }
}

checkHealth();

// ── State ─────────────────────────────────────────────────────────────────────

let viewer: InstanceType<typeof CesiumType.Viewer> | null = null;
let fetchCount = 0;

// ── Load button ───────────────────────────────────────────────────────────────

document.getElementById('btn-load')!.addEventListener('click', async () => {
  const serverUrl  = (document.getElementById('inp-server') as HTMLInputElement).value.trim();
  const modulePath = (document.getElementById('inp-module') as HTMLInputElement).value.trim();
  const assetsPath = (document.getElementById('inp-assets') as HTMLInputElement).value.trim();

  configureCesiumServer({ serverUrl, modulePath, assetsPath });

  const btnLoad = document.getElementById('btn-load') as HTMLButtonElement;
  btnLoad.disabled = true;
  document.getElementById('overlay')!.classList.add('show');
  setStatus('loading', 'Fetching Cesium from server…');
  log(`Requesting: ${serverUrl}${modulePath}`);

  const t0 = performance.now();
  try {
    const Cesium = await loadCesium();
    const loadMs = Math.round(performance.now() - t0);

    // Measure cached re-call
    const t1 = performance.now();
    await loadCesium();
    const cacheMs = Math.round(performance.now() - t1);

    fetchCount++;
    metric('m-load',  String(loadMs));
    metric('m-cache', String(cacheMs));
    metric('m-reqs',  String(fetchCount));
    log(`Cesium loaded in ${loadMs} ms`, 'ok');
    log(`Cache hit: ${cacheMs} ms (in-memory)`, 'ok');

    // Inject CesiumWidget.css dynamically — must come from the same server
    // that served Cesium.js so relative URLs inside it resolve correctly.
    const cssUrl = `${serverUrl}${assetsPath}/Widgets/CesiumWidget.css`;
    if (!document.querySelector(`link[href="${cssUrl}"]`)) {
      const link = document.createElement('link');
      link.rel  = 'stylesheet';
      link.href = cssUrl;
      document.head.appendChild(link);
    }

    // Mount viewer
    document.getElementById('placeholder')!.style.display = 'none';
    const container = document.getElementById('cesium-container')!;
    container.style.display = 'block';

    viewer = new Cesium.Viewer('cesium-container', {
      animation: false, baseLayerPicker: false, fullscreenButton: false,
      geocoder: false, homeButton: true, infoBox: false,
      sceneModePicker: true, selectionIndicator: false,
      timeline: false, navigationHelpButton: false,
      // imageryProvider: new Cesium.TileMapServiceImageryProvider({
      //   url: Cesium.buildModuleUrl('Assets/Textures/NaturalEarthII'),
      // }),
    });

    setStatus('ready', 'Cesium loaded and viewer active');
    log('Cesium.Viewer mounted successfully', 'ok');

    (document.getElementById('btn-fly') as HTMLButtonElement).disabled = false;
    btnLoad.textContent = '✓ Loaded (click to re-load)';
    btnLoad.disabled = false;

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    log(msg, 'err');
    setStatus('error', 'Failed — check log');
    btnLoad.disabled = false;
  } finally {
    document.getElementById('overlay')!.classList.remove('show');
  }
});

// ── Fly button ────────────────────────────────────────────────────────────────

document.getElementById('btn-fly')!.addEventListener('click', async () => {
  if (!viewer) return;
  const Cesium = await loadCesium();
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(-74.006, 40.7128, 800_000),
    duration: 2.5,
  });
  log('Flying to New York City');
});

// ── Reset button ──────────────────────────────────────────────────────────────

document.getElementById('btn-reset')!.addEventListener('click', () => {
  if (viewer) {
    try { viewer.destroy(); } catch {}
    viewer = null;
  }
  resetCesiumLoader();
  fetchCount = 0;

  document.getElementById('cesium-container')!.style.display = 'none';
  document.getElementById('placeholder')!.style.display = '';
  (document.getElementById('btn-fly')  as HTMLButtonElement).disabled = true;
  (document.getElementById('btn-load') as HTMLButtonElement).disabled = false;
  (document.getElementById('btn-load') as HTMLButtonElement).textContent = '⚡ Load Cesium remotely';
  document.getElementById('log')!.innerHTML = '';
  metric('m-load', '—'); metric('m-cache', '—'); metric('m-reqs', '0');
  setStatus('idle', 'Idle — Cesium not loaded');
  log('Cache cleared. Ready for a fresh load.');
  checkHealth();
});

log('Demo ready. Cesium is not loaded — 0 KB of Cesium in this bundle.');
log('Click "Load Cesium remotely" to fetch it on demand.', 'info');
