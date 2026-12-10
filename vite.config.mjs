import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./landing', import.meta.url)) } },
  esbuild: { jsx: 'automatic' },
  build: { rollupOptions: { input: ['index.html', 'studio.html', 'projects.html', 'billing.html', 'admin.html', 'deploy-guide.html'] } },
})
