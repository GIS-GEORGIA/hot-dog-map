import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/hot-dog-map/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'ცხელი ძაღლის რუკა',
        short_name: 'ცხელი ძაღლი',
        description: 'სერიალის ადგილები რუკაზე და გეო ქვიზი',
        theme_color: '#fff6e3',
        background_color: '#fff6e3',
        display: 'standalone',
        start_url: '/hot-dog-map/',
        scope: '/hot-dog-map/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,geojson,woff2}']
      }
    })
  ]
})
