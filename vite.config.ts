import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type PluginOption} from 'vite';

const rootDir = import.meta.dirname;
const pkgJson = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf-8')) as {
  version?: string;
};
const appVersion = `v${pkgJson.version || '1.0.5'}`;
const buildDate = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

function readUiV4CacheTag(): string {
  try {
    const verSource = fs.readFileSync(path.resolve(rootDir, 'src/ui-v4/version.ts'), 'utf-8');
    const stageMatch = verSource.match(/stage:\s*'(alpha|beta|final)'/);
    const numMatch = verSource.match(/number:\s*([1-5])/);
    if (stageMatch && numMatch) {
      return `v4-${stageMatch[1]}-${numMatch[1]}`;
    }
  } catch {
    // Fallback tag
  }
  return 'v4-alpha-1';
}
const uiV4CacheTag = readUiV4CacheTag();

export default defineConfig(async ({command}) => {
  let pwaPlugin: PluginOption;
  if (command === 'build') {
    const {VitePWA} = await import('vite-plugin-pwa');
    pwaPlugin = VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: [
        'icon.svg',
        'apple-touch-icon.png',
        'ui-v4/desert-bg-1280.webp',
        'ui-v4/desert-bg-640.webp',
        'assets/aistudio/img_theme_persian_tile_1795807291623_09490764.jpg',
      ],
      manifest: {
        name: 'Bodycam Vanguard — Tactical FPS',
        short_name: 'Vanguard',
        description: 'Tactical Bodycam FPS with 1v1 & 2v2 P2P Multiplayer and Training Mode',
        theme_color: '#070b12',
        background_color: '#070b12',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        start_url: './',
        scope: './',
        id: './',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cacheId: `vanguard-ui-${uiV4CacheTag}`,
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2}'],
        globIgnores: ['**/ads/**', '**/models/**'],
        navigateFallbackDenylist: [/^\/api\//, /\/assets\//, /\/models\//],
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/ads\/.*\.(?:jpg|jpeg|webp|png)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: `vanguard-ad-media-${uiV4CacheTag}`,
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    });
  } else {
    // Dev-only lightweight shim avoids loading workbox-build during dev cold-start
    pwaPlugin = {
      name: 'dev-pwa-register-shim',
      apply: 'serve' as const,
      resolveId(id: string) {
        if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
        return null;
      },
      load(id: string) {
        if (id === '\0virtual:pwa-register') {
          return 'export function registerSW() { return async () => {}; }';
        }
        return null;
      },
    };
  }

  return {
    base: './',
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __BUILD_DATE__: JSON.stringify(buildDate),
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      rolldownOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
          codeSplitting: {
            groups: [
              {
                name: 'vendor-three',
                test: /node_modules[\\/]three[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-peer',
                test: /node_modules[\\/](peerjs|webrtc-adapter|eventemitter3|js-binarypack)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      pwaPlugin,
      // Dev-only safeguard for Vite 8 @vite/client: when the HMR WebSocket cannot connect
      // (e.g. behind a proxy or with HMR disabled), ws stays undefined while connect() resolves.
      // Guarding ws.send prevents `TypeError: Cannot read properties of undefined (reading 'send')`.
      {
        name: 'guard-vite-client-ws-send',
        apply: 'serve' as const,
        transform(code: string, id: string) {
          if (id.includes('vite/dist/client/client.mjs') && code.includes('ws.send(JSON.stringify(data))')) {
            return {
              code: code.replace(
                'ws.send(JSON.stringify(data))',
                'if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(data))',
              ),
              map: null,
            };
          }
          return null;
        },
      },
      // Copies src/assets into dist/ and generates dist/404.html for GitHub Pages static SPA hosting.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build' as const,
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const indexHtml = path.resolve(distDir, 'index.html');
          const notFoundHtml = path.resolve(distDir, '404.html');
          if (fs.existsSync(indexHtml)) {
            fs.copyFileSync(indexHtml, notFoundHtml);
          }
          // Prevent GitHub Pages Jekyll processing so static assets always resolve
          const noJekyllFile = path.resolve(distDir, '.nojekyll');
          fs.writeFileSync(noJekyllFile, '');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
