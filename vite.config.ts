import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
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
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,svg,png}'] },
    }),
  ],
})
