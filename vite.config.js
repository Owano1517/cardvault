import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // GitHub Pages serves the app from /cardvault/; locally it's at the root.
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    // Run in a US time zone so date bugs that only show up away from UTC (like "today" flipping
    // to tomorrow in the evening) are caught on every machine, including UTC CI runners.
    env: { TZ: 'America/New_York' },
  },
});
