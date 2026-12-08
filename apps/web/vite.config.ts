/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Em desenvolvimento, /v1 vai para a API local. O preview (testes) fica sem proxy de propósito.
  server: { port: 5173, proxy: { '/v1': 'http://127.0.0.1:3333' } },
  preview: { proxy: {} },
  build: { manifest: true },
  test: { environment: 'jsdom', include: ['src/**/*.test.ts'] }
})
