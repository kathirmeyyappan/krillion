import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // GitHub Pages serves index.html under /krillion/, Modal serves room.html at /
  build: { rollupOptions: { input: ['index.html', 'room.html'] } },
});
