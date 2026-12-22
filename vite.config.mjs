import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'dist/browser',
    rollupOptions: { input: ['index.html', 'editor.html'] },
  },
  worker: { format: 'es' },
})
