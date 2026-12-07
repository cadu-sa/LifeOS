import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Uses relative base './' so the app works seamlessly on GitHub Pages
// both at https://<user>.github.io/<repo>/ and at custom domains.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
