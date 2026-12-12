import { fileURLToPath } from 'node:url'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { BRAND, ROUTES } from './src/lib/routes.ts'
import { jsonLd, robots, sitemap, withRoute } from './src/lib/seo.ts'

// jsPDF loads these only for html() and SVG rendering, which the app does not use.
const empty = fileURLToPath(
  new URL('./src/lib/stubs/empty.ts', import.meta.url),
)

/**
 * Gives each tool its own page with its own title and description, so
 * search engines index /speed/, /dns/ and so on separately, and writes the
 * sitemap and robots.txt. Every page loads the same app.
 */
function seoPages(): Plugin {
  return {
    name: 'seo-pages',
    enforce: 'post',
    transformIndexHtml(html) {
      return withRoute(html, ROUTES.overview).replace(
        '</head>',
        '  <script type="application/ld+json">' +
          jsonLd() +
          '</script>\n  </head>',
      )
    },
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') return
      const html = String(index.source)
      for (const route of Object.values(ROUTES)) {
        if (route.path === '/') continue
        this.emitFile({
          type: 'asset',
          fileName: route.path.slice(1) + 'index.html',
          source: withRoute(html, route),
        })
      }
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: sitemap(new Date().toISOString().slice(0, 10)),
      })
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots() })
    },
  }
}

export default defineConfig({
  resolve: {
    alias: { html2canvas: empty, canvg: empty, dompurify: empty },
  },
  plugins: [
    react(),
    tailwindcss(),
    seoPages(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: BRAND,
        short_name: BRAND,
        description: ROUTES.overview.description,
        theme_color: '#0b0e12',
        background_color: '#0b0e12',
        display: 'standalone',
        icons: [192, 512].map((n) => ({
          src: '/icon-' + n + '.png',
          sizes: n + 'x' + n,
          type: 'image/png',
        })),
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        // The PDF library loads on demand and is not needed offline.
        globIgnores: ['**/jspdf*.js'],
      },
    }),
  ],
})
