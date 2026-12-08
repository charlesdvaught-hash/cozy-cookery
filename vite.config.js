import { defineConfig } from 'vite';
export default defineConfig({
  // Relative asset paths make this build work at a GitHub Pages project URL.
  base: './',
  server: { host: '0.0.0.0', allowedHosts: true },
});
