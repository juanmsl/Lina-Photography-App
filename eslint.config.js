import { defineConfig, globalIgnores } from 'eslint/config';
import EslintConfig from 'polpo-eslint-config/react';

export default defineConfig([
  // Build output (electron-vite writes out/; a packaged app would go to dist/).
  globalIgnores(['out', 'dist']),
  ...EslintConfig,
]);
