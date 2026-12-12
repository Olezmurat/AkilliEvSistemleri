/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // shadcn / Magic UI bileşenleri @/ ile içe aktarır
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    proxy: {
      // SSE dahil tüm API istekleri backend'e gider; tarayıcı tek köken görür (CORS gerekmez)
      '/api': { target: 'http://localhost:8080', changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    // Tema testi index.css'in metnini okur; diğer CSS içe aktarımları boş kalır
    css: { include: [/index\.css/] },
  },
})
