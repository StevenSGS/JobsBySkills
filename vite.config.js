import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5199,
    host: "127.0.0.1",
    // The dev server proxies /api to the local API so the frontend never needs
    // to know a separate origin. Same path in dev and in production behind the
    // reverse proxy, which is why the client has one API_BASE and no branching.
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_API || 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
})
