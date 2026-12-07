import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

export default defineConfig({
  // Node side: settings, Keychain, Cloudinary and Sanity. Its dependencies stay in node_modules (externalized).
  main: {},
  /*
   * The bridge between the window and the main process. Built as CommonJS so
   * the window can keep Electron's sandbox on (a sandboxed preload cannot be ESM).
   */
  preload: {
    build: {
      rolldownOptions: {
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  // The interface: React, Polpo and Tailwind, like the sites.
  renderer: {
    resolve: { alias: { '@': resolve('src/renderer/src') } },
    plugins: [react(), tailwindcss()],
  },
});
