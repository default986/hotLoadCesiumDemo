/**
 * demo/src/CesiumLoader.ts
 *
 * Lazy remote Cesium loader.
 * Cesium is NEVER bundled by Vite — it is fetched from the on-prem server
 * on first use and cached in memory for the session.
 *
 * Bundle cost: 0 bytes of Cesium code.
 */

import type * as CesiumType from 'cesium';

export interface CesiumServerConfig {
  /** Base URL of your Cesium server. e.g. "http://localhost:8080" */
  serverUrl:   string;
  /** Path to the ESM shim. Default: "/cesium/cesium-esm.js" */
  modulePath?: string;
  /** Path Cesium uses to resolve Workers/Assets/Widgets. Default: "/cesium" */
  assetsPath?: string;
  /** Timeout in ms before giving up. Default: 30000 */
  timeoutMs?:  number;
}

type CesiumModule = typeof CesiumType;

let _config:  Required<CesiumServerConfig> | null = null;
let _promise: Promise<CesiumModule> | null        = null;
let _module:  CesiumModule | null                 = null;

export function configureCesiumServer(cfg: CesiumServerConfig): void {
  _config = {
    serverUrl:  cfg.serverUrl.replace(/\/$/, ''),
    modulePath: cfg.modulePath ?? '/cesium/cesium-esm.js',
    assetsPath: cfg.assetsPath ?? '/cesium',
    timeoutMs:  cfg.timeoutMs  ?? 30_000,
  };
}

/**
 * Load Cesium from the remote server.
 * First call fetches and caches. All subsequent calls return the cached module instantly.
 */
export async function loadCesium(): Promise<CesiumModule> {
  if (_module)  return _module;
  if (_promise) return _promise;

  if (!_config) throw new Error(
    '[CesiumLoader] Call configureCesiumServer() before loadCesium().'
  );

  const { serverUrl, modulePath, assetsPath, timeoutMs } = _config;

  // CESIUM_BASE_URL tells the shim where to find Workers/, Assets/, Widgets/.
  // The shim also sets this itself, but we set it here first as a safety net.
  (window as Window & { CESIUM_BASE_URL?: string }).CESIUM_BASE_URL =
    `${serverUrl}${assetsPath}/`;

  const moduleUrl = `${serverUrl}${modulePath}`;

  _promise = Promise.race<CesiumModule>([
    // The shim at /cesium/cesium-esm.js is a true ES module whose default
    // export is the Cesium API object — resolved after the UMD bundle loads
    // via a <script> tag (the only reliable way to get window.Cesium set).
    import(/* @vite-ignore */ moduleUrl).then(mod => {
      const api = (mod as { default?: unknown }).default;
      if (!api || typeof (api as Record<string,unknown>)['buildModuleUrl'] !== 'function') {
        throw new Error(
          '[CesiumLoader] Shim did not return the Cesium API. ' +
          'Check that http://localhost:8080/cesium/Cesium.js is accessible.'
        );
      }
      _module = api as CesiumModule;
      return _module;
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(
        new Error(`[CesiumLoader] Timed out after ${timeoutMs}ms — is the server running?`)
      ), timeoutMs)
    ),
  ]);

  return _promise;
}

export function getCesiumSync(): CesiumModule | null { return _module; }

export function resetCesiumLoader(): void {
  _promise = null;
  _module  = null;
}
