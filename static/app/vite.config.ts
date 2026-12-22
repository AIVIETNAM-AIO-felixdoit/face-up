import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
// Forge serves the bundle from a nested path, so asset URLs must be relative.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), tailwind()],
  resolve: mode === 'mock' ? { alias: { '@forge/bridge': '/src/bridge-stub.ts' } } : {},
}));
