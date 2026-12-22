import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The proxy sends every request that starts with /api to our Express server,
// so the React code can simply call "/api/..." without writing the full address.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
