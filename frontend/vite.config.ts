import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // The empty prefix reads every name in .env. They are used only here and never reach the browser.
  const env = loadEnv(mode, '.', '');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: Number(env.FRONTEND_PORT) || 5173,
      proxy: { '/api': env.BACKEND_URL || 'http://127.0.0.1:4000' },
    },
  };
});
