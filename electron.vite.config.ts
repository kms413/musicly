import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      lib: { entry: 'electron/main/index.ts' },
      outDir: 'out/main',
      emptyOutDir: true
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      lib: { entry: 'electron/preload/index.ts' },
      outDir: 'out/preload',
      emptyOutDir: true
    }
  },
  renderer: {
    root: '.',
    plugins: [vue()],
    build: {
      rollupOptions: {
        input: { index: 'index.html' }
      },
      outDir: 'out/renderer',
      emptyOutDir: true
    }
  }
})
