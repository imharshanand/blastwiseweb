import { readFileSync } from 'node:fs';

import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

import { pages, pageTitle } from './src/app/pages';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

/** Where the site lives: '/' on its own domain, '/<repository>/' on GitHub Pages. */
const base = `/${process.env.BASE_PATH ?? ''}/`.replace(/\/{2,}/g, '/');

/**
 * Only the site's own files may run or be loaded, and nothing typed can be sent
 * elsewhere. Add the address of an API to connect-src when there is one.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "connect-src 'self'",
  'frame-src blob:',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/**
 * Writes one HTML file per page, so that every address works on a plain file
 * host, and 404.html for the rest.
 */
function pageFiles(): Plugin {
  return {
    name: 'page-files',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset') throw new Error('index.html was not built');
        const template = String(index.source).replace(
          '<meta charset="utf-8" />',
          `$&\n    <meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy}" />`,
        );
        const html = (title: string, description: string) =>
          template
            .replace(/<title>.*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
            .replace(
              /(<meta name="description" content=")"/,
              (_match, start: string) => `${start}${escapeHtml(description)}"`,
            );
        for (const page of pages) {
          const source = html(pageTitle(page), page.description);
          if (page.path === '/') index.source = source;
          else
            this.emitFile({ type: 'asset', fileName: `${page.path.slice(1)}/index.html`, source });
        }
        this.emitFile({
          type: 'asset',
          fileName: '404.html',
          source: html('Page not found | BlastWise', 'There is nothing at this address.'),
        });
        const licence = (name: string, file: string) => `${name}\n\n${readFileSync(file, 'utf8')}`;
        this.emitFile({
          type: 'asset',
          fileName: 'font-licences.txt',
          source: [
            licence('Barlow', 'node_modules/@fontsource/barlow/LICENSE'),
            licence('Barlow Condensed', 'node_modules/@fontsource/barlow-condensed/LICENSE'),
            licence('Roboto (in PDF reports)', 'src/assets/fonts/LICENSE.txt'),
          ].join('\n\n----------\n\n'),
        });
      },
    },
  };
}

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(version) },
  resolve: {
    // Parts of jsPDF that turn web pages into PDFs. Reports do not use them.
    alias: Object.fromEntries(
      ['html2canvas', 'dompurify', 'canvg'].map((name) => [
        name,
        `${import.meta.dirname}/src/shared/unused.ts`,
      ]),
    ),
  },
  build: { license: { fileName: 'licences.txt' } },
  plugins: [
    react(),
    pageFiles(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'BlastWise',
        short_name: 'BlastWise',
        description: 'Rock-blasting calculators, layouts and reference tables.',
        theme_color: '#1f5c66',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['index.html', '**/*.{js,css,woff2,ttf,svg,png}'],
        navigateFallbackDenylist: [/\.txt$/],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
