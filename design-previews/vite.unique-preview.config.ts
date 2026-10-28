import path from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const repoRoot = path.resolve(import.meta.dirname, '..');

export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: path.resolve(repoRoot, 'client'),
  resolve: {
    alias: {
      '@': path.resolve(repoRoot, 'client/src'),
      '@shared': path.resolve(repoRoot, 'shared'),
    },
  },
  server: { host: '127.0.0.1', port: 5174 },
});
