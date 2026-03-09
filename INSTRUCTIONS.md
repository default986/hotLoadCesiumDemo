# Cesium Lazy Loader — Setup & Run Instructions

## Prerequisites

- **Node.js 18 or newer** — download from https://nodejs.org
- **Internet access** during setup only (to download npm packages).
  After setup the whole thing runs fully on-prem / offline.

Verify your Node version:
```
node --version
```
It must print `v18.x.x` or higher.

---

## Repo structure

```
cesium-lazy-loader/
│
├── install.js          ← run this once after cloning
├── start.js            ← run this to start both processes
│
├── server/             ← on-prem Cesium static file server (port 8080)
│   ├── src/server.ts
│   ├── scripts/copy-cesium.js
│   ├── package.json
│   └── tsconfig.json
│
└── demo/               ← interactive Vite demo app (port 3000)
    ├── src/
    │   ├── main.ts
    │   └── CesiumLoader.ts
    ├── index.html
    ├── vite.config.ts
    └── package.json
```

---

## Step 1 — Install

Open a terminal in the repo root folder and run:

```
node install.js
```

This does three things in order:
1. Runs `npm install` inside `/server`  (installs Express, TypeScript, Cesium, etc.)
2. Runs `npm install` inside `/demo`    (installs Vite, TypeScript, etc.)
3. Copies the Cesium build output from `server/node_modules/cesium/Build/Cesium/`
   into `server/public/cesium/` so the server can serve it

Expected output (abbreviated):
```
━━━  Step 1 / 3 — installing server dependencies
  ... npm output ...

━━━  Step 2 / 3 — installing demo dependencies
  ... npm output ...

━━━  Step 3 / 3 — copying Cesium files into server/public/cesium

  Copying Cesium 1.114.0 -> server/public/cesium/

  ✓  Cesium.js           1 file    3.9 MB
  ✓  Workers/          41 files    2.1 MB
  ✓  Assets/           87 files    8.4 MB
  ✓  Widgets/          12 files    0.1 MB

  Total: 14.5 MB copied to server/public/cesium/

━━━  All done!
     Start the project with:  node start.js
```

---

## Step 2 — Start

```
node start.js
```

This builds the server TypeScript (if not already built) and starts both:

| Process | URL |
|---|---|
| Cesium on-prem server | http://localhost:8080 |
| Demo app (Vite) | http://localhost:3000 |

Expected output:
```
  Cesium server  ->  http://localhost:8080
  Demo app       ->  http://localhost:3000
  Ctrl+C to stop

[SERVER] Cesium.js  -> http://localhost:8080/cesium/Cesium.js
[SERVER] Health     -> http://localhost:8080/health
[DEMO]   VITE v5.x ready in ...ms
[DEMO]   Local: http://localhost:3000/
```

---

## Step 3 — Open the demo

Open your browser and go to:

```
http://localhost:3000
```

The demo UI will appear. The header shows **● server online** when the
Cesium server is reachable.

The **Server URL** field defaults to `http://localhost:8080` — this points
directly at the Cesium server, bypassing Vite. This is intentional: Vite's
dev server transforms JS files it proxies, which breaks Cesium's UMD bundle.
Loading directly from port 8080 serves the file raw and untouched.

Click **"⚡ Load Cesium remotely"** to trigger the lazy load.

Watch the event log — you will see:
- The request being made to the server
- Cesium loading in X ms (first time, over localhost)
- The cache hit time (~0 ms) on subsequent calls
- The Cesium 3D globe mounting in the right panel

Click **"🗺 Fly to New York"** after loading to test the viewer.

---

## Verify the server is working independently

In a separate terminal:
```
curl http://localhost:8080/health
```
Expected response:
```json
{ "status": "ok", "checks": { "Cesium.js": true, "Workers/": true, "Assets/": true, "Widgets/": true } }
```

---

## Stop

Press **Ctrl+C** in the terminal running `node start.js`. Both processes shut down.

---

## Re-running after a restart

You only need to run `node install.js` once. After that, just:
```
node start.js
```

---

## Upgrading Cesium

```
cd server
npm install cesium@latest
cd ..
node -e "require('./server/scripts/copy-cesium.js')"
node start.js
```

---

## Deploying to a real on-prem server (production)

1. Copy the `/server` folder to your internal server machine.
2. Run `npm install` inside it.
3. Run `node scripts/copy-cesium.js` inside it.
4. Set the `ALLOWED_ORIGINS` environment variable to your app's URL:
   ```
   ALLOWED_ORIGINS=https://myapp.corp.local node dist/server.js
   ```
5. In your application, call:
   ```ts
   configureCesiumServer({ serverUrl: 'https://gis.corp.local:8080' });
   ```

---

## Troubleshooting

**"Cannot reach Cesium server"** in the demo
→ Make sure `node start.js` is running and nothing else is using port 8080.

**Port already in use**
→ Change the port: `PORT=8081 node start.js` and update the demo's server URL to match.

**Cesium viewer is blank / black globe**
→ The `Assets/` or `Widgets/` folder may not have copied correctly.
  Check: `http://localhost:8080/health`

**node start.js fails with TypeScript errors**
→ Run `cd server && npx tsc` to see the exact error.
   Make sure you are on Node 18+.
