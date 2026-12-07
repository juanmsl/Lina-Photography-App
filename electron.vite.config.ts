import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

export default defineConfig({
  /*
   * Node side: settings, Keychain, Cloudinary and Sanity. Its dependencies
   * (the Cloudinary SDK) are bundled into out/main, so the packaged app ships
   * no node_modules: every package is a devDependency.
   */
  main: { build: { externalizeDeps: false } },
  /*
   * The bridge between the window and the main process. Built as CommonJS so
   * the window can keep Electron's sandbox on (a sandboxed preload cannot be ESM).
   */
  preload: {
    build: {
      externalizeDeps: false,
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
