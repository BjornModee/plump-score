// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import AstroPWA from '@vite-pwa/astro';

// https://astro.build/config
export default defineConfig({
  integrations: [
    preact(),
    AstroPWA({
      registerType: 'autoUpdate',
      // The manifest link and this script are emitted into <head> by Layout.astro
      // via `virtual:pwa-info`; nothing is injected automatically.
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Plump',
        short_name: 'Plump',
        description: 'Protokoll för kortspelet Plump — bud, stick, poäng och plumpar.',
        lang: 'sv',
        theme_color: '#17518c',
        background_color: '#0c1520',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // Explicitly undefined, not omitted: @vite-pwa/astro defaults this to
        // '/' whenever the key is absent. This is a multi-page site, not an
        // SPA — every page is precached in its own right, and a catch-all
        // navigation route answers /game and /regler with the home page.
        //
        // ?id=… is how a game is resumed. Without this the precache lookup for
        // /game?id=abc misses (the id is part of the key), so the request would
        // fall through to the network and fail offline.
        ignoreURLParametersMatching: [/^id$/],
        navigateFallback: undefined,
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    // One island, one stylesheet — inlining avoids a render-blocking request.
    inlineStylesheets: 'auto',
  },
  vite: {
    build: {
      // Keep the island in a single chunk; there is nothing worth code-splitting.
      cssCodeSplit: false,
    },
  },
});
