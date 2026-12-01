import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  const buildTimestamp = new Date().toISOString();
  const isCapacitorBuild = process.env.CAPACITOR_BUILD === 'true';

  return {
    define: {
      __APP_BUILD_TIME__: JSON.stringify(buildTimestamp)
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        disable: isCapacitorBuild,
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg', 'icon-192.png', 'icon-512.png'],
        manifest: {
          id: '/',
          name: 'Kadi POS',
          short_name: 'Kadi POS',
          description: 'نظام نقاط البيع وإدارة المبيعات والمخزون المستوحى من سلة و Loyverse مع دعم باركود البلوتوث والطباعة الحرارية',
          theme_color: '#111111',
          background_color: '#ffffff',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          orientation: 'any',
          icons: [
            {
              src: '/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ]
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          sourcemap: false,
          maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//],
          ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^_v$/],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,jpg}'],
          runtimeCaching: [
            {
              urlPattern: /^\/api\/.*/i,
              handler: 'NetworkOnly'
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            }
          ]
        },
        devOptions: {
          enabled: true,
          type: 'module'
        }
      })
    ],
    resolve: {
      alias: {
        '@': rootDir
      }
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-firebase', test: /node_modules\/.*firebase/ },
              { name: 'vendor-charts', test: /node_modules\/(?:recharts|d3-)/ },
              { name: 'vendor-xlsx', test: /node_modules\/xlsx/ },
              { name: 'vendor-pdf', test: /node_modules\/(?:jspdf|html2canvas)/ },
              { name: 'vendor-ocr', test: /node_modules\/tesseract/ },
              { name: 'vendor-barcode', test: /node_modules\/@zxing/ },
              { name: 'vendor-ui', test: /node_modules\/(?:lucide-react|motion)/ }
            ]
          }
        }
      }
    },
    server: {
      hmr: false,
      ws: false as const,
      watch: null
    }
  };
});
