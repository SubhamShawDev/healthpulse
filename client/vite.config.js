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
      // Socket.io (live notifications, chat and video calls) uses WebSockets
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
});
