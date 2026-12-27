import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

function readPackageVersion(): string {
  try {
    const raw = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8');
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version && parsed.version !== '0.0.0' ? parsed.version : '1.0.144';
  } catch {
    return '1.0.144';
  }
}

function readAndroidVersionCode(): number {
  try {
    const raw = fs.readFileSync(path.join(rootDir, 'android', 'version.properties'), 'utf8');
    const match = raw.match(/^APP_VERSION_CODE\s*=\s*(\d+)/m);
    if (match) {
      const code = Number.parseInt(match[1], 10);
      if (Number.isFinite(code) && code > 0) return code;
    }
  } catch {
    // ignore missing version.properties
  }
  return 1144;
}

export default defineConfig(() => {
  const buildTimestamp = new Date().toISOString();
  const isCapacitorBuild = process.env.CAPACITOR_BUILD === 'true';
  const appVersion = (process.env.APP_VERSION || readPackageVersion()).trim();
  const parsedVersionCode = Number.parseInt(process.env.APP_VERSION_CODE || '', 10);
  const appVersionCode =
    Number.isFinite(parsedVersionCode) && parsedVersionCode > 0
      ? parsedVersionCode
      : readAndroidVersionCode();
  const repoSlug = (process.env.GITHUB_REPOSITORY || '').trim();
  const apkDownloadUrl = (
    process.env.VITE_APK_DOWNLOAD_URL ||
    process.env.APK_DOWNLOAD_URL ||
    (repoSlug ? `https://github.com/${repoSlug}/releases/latest/download/kadi-pos.apk` : '')
  ).trim();

  const versionManifestPayload = JSON.stringify(
    {
      appId: 'com.kadipos.app',
      appName: 'Kadi POS',
      version: appVersion,
      versionCode: appVersionCode,
      buildTime: buildTimestamp,
      webUrl: 'https://kadi-pos.vercel.app',
      apkDownloadUrl
    },
    null,
    2
  );

  const appVersionManifestPlugin: Plugin = {
    name: 'kadi-app-version-manifest',
    configureServer(server) {
      server.middlewares.use('/app-version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.end(versionManifestPayload);
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'app-version.json',
        source: versionManifestPayload
      });
    }
  };

  return {
    define: {
      __APP_BUILD_TIME__: JSON.stringify(buildTimestamp),
      __APP_VERSION__: JSON.stringify(appVersion),
      __APP_VERSION_CODE__: JSON.stringify(appVersionCode),
      __APP_DEFAULT_APK_URL__: JSON.stringify(apkDownloadUrl)
    },
    plugins: [
      react(),
      tailwindcss(),
      appVersionManifestPlugin,
      VitePWA({
        disable: isCapacitorBuild,
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'icon.svg',
          'icon-192.png',
          'icon-512.png',
          'pwa-192x192.png',
          'pwa-maskable-512x512.png',
          'audio/adhan/morocco.mp3',
          'audio/adhan/short_alert.mp3'
        ],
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
          navigateFallbackDenylist: [/^\/api\//, /^\/__\//, /^\/\.well-known\//],
          ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^_v$/],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2,jpg}'],
          globIgnores: ['**/app-version.json', '**/audio/adhan/**'],
          runtimeCaching: [
            {
              urlPattern: /\/audio\/adhan\/.*\.mp3$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'kadi-adhan-audio',
                expiration: {
                  maxEntries: 16,
                  maxAgeSeconds: 60 * 60 * 24 * 365
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /\/api\/.*/i,
              method: 'GET',
              handler: 'NetworkOnly'
            },
            {
              urlPattern: /\/api\/.*/i,
              method: 'POST',
              handler: 'NetworkOnly'
            },
            {
              urlPattern: /\/app-version\.json(?:\?.*)?$/i,
              handler: 'NetworkOnly'
            },
            {
              urlPattern: /^https:\/\/res\.cloudinary\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'kadi-cloudinary-images',
                expiration: {
                  maxEntries: 3000,
                  maxAgeSeconds: 60 * 60 * 24 * 365 * 2
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'kadi-supabase-images',
                expiration: {
                  maxEntries: 1000,
                  maxAgeSeconds: 60 * 60 * 24 * 365
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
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
              { name: 'vendor-heic', test: /node_modules\/heic2any/ },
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
