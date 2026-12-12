import { fileURLToPath } from 'node:url'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// jsPDF loads these only for html() and SVG rendering, which the app does not use.
const empty = fileURLToPath(
  new URL('./src/lib/stubs/empty.ts', import.meta.url),
)

export default defineConfig({
  resolve: {
    alias: { html2canvas: empty, canvg: empty, dompurify: empty },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'MyIP Pro',
        short_name: 'MyIP Pro',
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
