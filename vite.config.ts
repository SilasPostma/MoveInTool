import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site at /MoveInTool/; the dev server stays at /.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/MoveInTool/' : '/',
  plugins: [react()],
  server: { port: 5173 },
}));
