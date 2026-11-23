import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';

const apiPort = process.env.PORT || '8787';

export default defineConfig({
  plugins: [stylex.vite(), react()],
  server: {
    host: '127.0.0.1',
    proxy: {'/api': `http://127.0.0.1:${apiPort}`},
  },
  preview: {
    proxy: {'/api': `http://127.0.0.1:${apiPort}`},
  },
});
