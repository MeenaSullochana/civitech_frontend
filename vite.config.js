import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Local only — production uses VITE_API_URL (full backend URL)
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
  preview: { port: 5173 },
});

