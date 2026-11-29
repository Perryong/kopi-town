import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  server: { proxy: { '/ws': { target: 'ws://localhost:2567', ws: true } } },
});
