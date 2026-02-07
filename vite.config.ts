import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'bitcoin-vendor': ['sats-connect', '@scure/btc-signer', '@scure/base'],
          'ui-vendor': ['lucide-react'],
          'monitoring': ['@sentry/react'],
        },
      },
    },
    chunkSizeWarningLimit: 300,
  },
})
