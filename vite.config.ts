import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { devApi } from './src/server/devPlugin';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // `npm run build:standalone` produces one self-contained HTML file that runs the engine in the
  // browser (mock Story Master, localStorage) — useful for previews with no server at all.
  const standalone = mode === 'standalone';
  return {
    plugins: [react(), ...(standalone ? [viteSingleFile()] : [devApi(env)])],
    define: { 'import.meta.env.VITE_API_MODE': JSON.stringify(standalone ? 'local' : env.VITE_API_MODE || 'http') },
    build: standalone ? { outDir: 'dist-standalone', assetsInlineLimit: 100_000_000 } : { outDir: 'dist' },
    server: { host: true, port: 5173 },
  };
});
