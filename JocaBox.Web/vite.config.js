import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import legacy from '@vitejs/plugin-legacy'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    legacy({
      targets: ['defaults', 'not IE 11', 'ios >= 12', 'safari >= 12']
    })
  ],
  server: {
    proxy: {
      '/api': {
        target: 'https://localhost:7046',
        changeOrigin: true,
        secure: false, // Ignorar certificado SSL inválido no dev
      }
    }
  }
})
