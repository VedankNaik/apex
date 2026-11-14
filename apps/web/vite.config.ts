import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { TanStackRouterVite } from '@tanstack/router-vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // `@apex/contracts` is built as CommonJS for the API. Vite serves linked
  // workspace packages as-is, so it must be pre-bundled to load in the browser.
  optimizeDeps: {
    include: ['@apex/contracts'],
  },
  // The app calls the API on its own origin (ADR-0010); in development that is
  // this proxy, as Vercel's rewrite is in production.
  server: { proxy: { '/api': 'http://localhost:3000' } },
  preview: { proxy: { '/api': 'http://localhost:3000' } },
  plugins: [
    react(),
    tailwindcss(),
    TanStackRouterVite(),
    VitePWA({
      registerType: 'autoUpdate',
      // Icons are generated from public/favicon.svg by `@vite-pwa/assets-generator --preset minimal-2023`.
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Apex — Motorcycle Routes',
        short_name: 'Apex',
        description: 'Discover the best motorcycle routes in India',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      // Registered from main.tsx through workbox-window. Leave `injectRegister`
      // at its default: that is what makes a new worker take over at once
      // (`skipWaiting` + `clientsClaim`), including on the first visit.
      workbox: {
        // The app shell is precached, so served cache-first: with its fonts (and
        // the icons above), it loads with no network.
        globPatterns: ['**/*.{js,css,html,woff2}'],
        // `/api` navigations (the Google sign-in) belong to the API, not the app
        // shell; the privacy policy is a page of its own.
        navigateFallbackDenylist: [/^\/api\//, /^\/privacy\.html$/],
        // Route data is stored by the routes collection (ADR-0006), not here.
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              // Only tiles a rider has viewed (OSM's usage policy rules out
              // prefetching). At 10–30 KB a tile, 3000 is about 30–90 MB; a
              // full disk evicts tiles rather than failing the request.
              expiration: {
                maxEntries: 3000,
                maxAgeSeconds: 7 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
            },
          },
          {
            // GPX files on storage (Neon Object Storage, or RustFS in
            // development), fetched only when a rider downloads one.
            urlPattern: /^https?:\/\/.+\/routes\/[^/]+\.gpx$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gpx-downloads',
              expiration: { maxEntries: 50, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
  ],
});
