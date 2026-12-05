import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA, type ManifestOptions} from 'vite-plugin-pwa';

const pwaManifest: Partial<ManifestOptions> = {
          id: '/',
          name: 'D.A ROYAL XPRESS – Enterprise Receipt & Financial Management System',
          short_name: 'D.A ROYAL',
          description:
            'Enterprise multi-user, multi-currency receipt and financial management system for D.A ROYAL XPRESS.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
          orientation: 'any',
          theme_color: '#10141e',
          background_color: '#0e1117',
          lang: 'en',
          dir: 'ltr',
          categories: ['business', 'finance', 'productivity'],
          prefer_related_applications: false,
          launch_handler: {
            client_mode: ['focus-existing', 'auto'],
          },
          icons: [
            {
              src: '/icons/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/pwa-maskable-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
          shortcuts: [
            {
              name: 'Create Receipt',
              short_name: 'New Receipt',
              description: 'Create a new service order and issue an official D.A ROYAL XPRESS receipt',
              url: '/?shortcut=create-receipt',
              icons: [
                {
                  src: '/icons/shortcut-receipt-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                  purpose: 'any',
                },
              ],
            },
            {
              name: 'Customers',
              short_name: 'Customers',
              description: 'Open Customer Directory and manage client accounts',
              url: '/?shortcut=customers',
              icons: [
                {
                  src: '/icons/shortcut-customers-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                  purpose: 'any',
                },
              ],
            },
            {
              name: 'Reports',
              short_name: 'Reports',
              description: 'View multi-currency financial summaries and revenue analytics',
              url: '/?shortcut=reports',
              icons: [
                {
                  src: '/icons/shortcut-reports-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                  purpose: 'any',
                },
              ],
            },
          ],
          screenshots: [
            {
              src: '/screenshots/desktop-wide.png',
              sizes: '1280x720',
              type: 'image/png',
              form_factor: 'wide',
              label: 'D.A ROYAL XPRESS Enterprise Financial Dashboard',
            },
            {
              src: '/screenshots/mobile-narrow.png',
              sizes: '540x960',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'D.A ROYAL XPRESS Mobile Receipt & Operations View',
            },
          ],
};

function devManifestPlugin(): Plugin {
  return {
    name: 'darx-dev-manifest',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/manifest.json') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.end(JSON.stringify(pwaManifest));
          return;
        }
        next();
      });
    },
    transformIndexHtml(html) {
      if (html.includes('rel="manifest"')) return html;
      return html.replace('</head>', '    <link rel="manifest" href="/manifest.json" />\n  </head>');
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      devManifestPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        manifestFilename: 'manifest.json',
        manifest: pwaManifest,
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//],
          ignoreURLParametersMatching: [/^shortcut$/, /^tab$/, /^utm_/, /^fbclid$/],
          runtimeCaching: [
            {
              urlPattern: /^\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      sourcemap: false,
    },
  };
});
