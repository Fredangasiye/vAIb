import { defineConfig } from 'vite';
// index.html is the two doors and the site. stairway.html (the climb) is kept in the repo but not built for now.
export default defineConfig({ appType: 'spa', build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
