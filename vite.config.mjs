import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import {buildBuiltinIndex} from './server/builtin-asset-index.mjs'

export default defineConfig({
  plugins: [tailwindcss(),{
    name:'captainhub-builtin-assets',
    async generateBundle(){
      const index=await buildBuiltinIndex(fileURLToPath(new URL('.',import.meta.url)))
      this.emitFile({type:'asset',fileName:'.builtin-assets.json',source:JSON.stringify(index)})
    },
  }],
  resolve: { alias: { '@': fileURLToPath(new URL('./landing', import.meta.url)) } },
  esbuild: { jsx: 'automatic' },
  build: { rollupOptions: { input: ['index.html', 'studio.html', 'projects.html', 'billing.html', 'admin.html', 'deploy-guide.html'] } },
})
