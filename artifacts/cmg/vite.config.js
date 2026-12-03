import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// WEB_PORT/API_PORT let you dodge local port clashes (macOS AirPlay Receiver owns :5000).
const webPort = Number(process.env.WEB_PORT || 5000)
const api = { target: `http://localhost:${process.env.API_PORT || 3001}`, changeOrigin: false, ws: true }

export default defineConfig({
  plugins: [react()],
  // Reown AppKit references process.env in a few places.
  define: { 'process.env': {} },
  server: {
    host: '0.0.0.0',
    port: webPort,
    strictPort: true,
    allowedHosts: true,
    proxy: { '/api': api, '/__clerk': api, '/mcp': api, '/llms.txt': api, '/llms-full.txt': api, '/skill.md': api },
  },
  preview: { host: '0.0.0.0', port: 5000 },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/[\\/]node_modules[\\/](@reown|@walletconnect|viem|ox|@solana|@wallet-standard|abitype|@noble|@scure|bs58|base-x|buffer)[\\/]/.test(id)) return 'wallet'
          if (/[\\/]node_modules[\\/]@clerk[\\/]/.test(id)) return 'clerk'
          if (/[\\/]node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return 'motion'
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react'
          return undefined
        },
      },
    },
  },
})
