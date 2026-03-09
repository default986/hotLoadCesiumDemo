import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3000,
    proxy: {
      // Proxy health/info endpoints — these are plain JSON, Vite won't transform them
      '/health':      { target: 'http://localhost:8080', changeOrigin: true },
      '/bundle-info': { target: 'http://localhost:8080', changeOrigin: true },

      // NOTE: We do NOT proxy /cesium here.
      // Vite transforms every JS file it proxies, which breaks the UMD bundle.
      // Instead, the demo loads Cesium directly from http://localhost:8080
      // so the raw UMD file is served untouched by Vite.
      // CORS is not an issue because both origins are localhost.
    },
  },
});
