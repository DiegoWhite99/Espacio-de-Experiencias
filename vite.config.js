import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { fileURLToPath } from 'node:url';

const ruta = (p) => fileURLToPath(new URL(p, import.meta.url));

// HTTPS en desarrollo: necesario para usar el micrófono (dictado por voz) desde
// un celular Android en la red local. Desactívalo con SIN_HTTPS=1 npm run dev
const usarHttps = !process.env.SIN_HTTPS;

export default defineConfig({
  // Rutas relativas: funciona en GitHub Pages (/Espacio-de-Experiencias/) y en cualquier carpeta
  base: './',
  plugins: usarHttps ? [basicSsl({ name: 'espacio-experiencias' })] : [],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: {
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      input: {
        main: ruta('./index.html'),
        qr: ruta('./qr.html'),
      },
    },
  },
});
