// vite.config.js — Vite configuration for both entry points (home and
// KeyShift) plus the dev server's clean-URL routing, which mirrors the
// production route registry in src/routes.js.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import { routeByPath } from './src/routes.js';
import { escapeHtml as escapeAttr } from './src/util.js';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, 'VITE_');
  const gtmId = (env.VITE_GTM_ID || process.env.VITE_GTM_ID || '').trim();

  return {
    build: {
      sourcemap: false,
      rollupOptions: {
        input: {
          home: resolve(root, 'index.html'),
          keyshift: resolve(root, 'keyshift/index.html')
        }
      }
    },
    plugins: [
      {
        name: 'dev-clean-urls',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (
              !req.url ||
              req.url.startsWith('/@') ||
              req.url.startsWith('/src/') ||
              req.url.startsWith('/node_modules/') ||
              req.url.startsWith('/assets/')
            ) {
              return next();
            }
            const [pathname, search = ''] = req.url.split('?');
            if (pathname === '/foundations/qwerty' || pathname === '/foundations/qwerty/') {
              res.writeHead(301, { Location: '/foundations/' });
              res.end();
              return;
            }
            const route = routeByPath(pathname);
            if (route?.app === 'practice' && pathname !== '/') {
              req.url = '/index.html' + (search ? '?' + search : '');
            } else if (route?.app === 'rivals') {
              req.url = '/keyshift/index.html' + (search ? '?' + search : '');
            }
            next();
          });
        }
      },
      {
        name: 'optional-gtm-meta',
        transformIndexHtml(html) {
          if (!gtmId) {
            return html.replace(
              /<script\b[^>]*src=["']\/assets\/analytics-gtm\.js["'][^>]*><\/script>/gi,
              ''
            );
          }
          return html.replace(
            '</head>',
            `<meta name="gtm-id" content="${escapeAttr(gtmId)}"></head>`
          );
        }
      }
    ]
  };
});
