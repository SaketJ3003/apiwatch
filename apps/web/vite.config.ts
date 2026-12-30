import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // The .env file sits in the project root. The empty prefix loads every name in it,
  // but only this file sees them. Nothing here reaches the browser.
  const env = loadEnv(mode, '../..', '');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: Number(env.WEB_PORT ?? 5174),
      strictPort: true,
      // The browser calls /api on the web address, and Vite passes it on to the API.
      proxy: { '/api': `http://localhost:${env.API_PORT ?? 3001}` },
    },
  };
});
