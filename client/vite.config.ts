import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { rollupOptions: { input: ['index.html', 'create.html', 'room.html', 'watch.html'] } },
});
