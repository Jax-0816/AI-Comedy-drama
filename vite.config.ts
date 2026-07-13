import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/generate-hotpot-video': 'http://localhost:8787',
      '/generate-talking-head-storyboard': 'http://localhost:8787',
      '/generate-talking-head-prompt-settings': 'http://localhost:8787',
      '/projects': 'http://localhost:8787'
    }
  },
  test: {
    environment: 'node',
    globals: true
  }
});
