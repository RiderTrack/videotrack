import {readFileSync} from 'fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// VideoTrack — configuración Vite (patrón TrackStack).
// base './' para que el build funcione igual en GitHub Pages,
// en el preview y dentro del WebView de Capacitor.

export default defineConfig(() => {
  return {
    base: './',
    // Versión de la app inyectada en build time desde package.json;
    // la compara el sistema de auto-actualización contra el último
    // release de GitHub.
    define: {
      __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version),
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      chunkSizeWarningLimit: 1200,
    },
  };
});
