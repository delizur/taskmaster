import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // The installable app: a manifest for adding it to the home screen, and a service worker
    // that saves the app's own files (code, fonts, icons) on the device, so it opens quickly
    // and without a connection. Chores still come live from Supabase, which it leaves alone.
    // A new version is saved in the background and used the next time the app is opened.
    // Only in builds (npm run build, then npm run preview): `npm run dev` has no service worker.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Taskmaster',
        short_name: 'Taskmaster',
        description: 'Household chores and shopping lists.',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        // the paper, as in index.html's theme-color
        background_color: '#fffdf7',
        theme_color: '#fffdf7',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // the fonts' Latin letters are saved up front; other alphabets (Cyrillic, Greek,
        // Vietnamese) only load if a name uses them, and are kept once they have
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        runtimeCaching: [
          {
            urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts' },
          },
        ],
        // any page of the app (e.g. /calendar) opens from the saved index.html
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    // unit tests only; browser tests in e2e/ run with Playwright
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
