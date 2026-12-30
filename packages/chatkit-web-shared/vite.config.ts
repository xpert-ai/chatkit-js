import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';
import { resolve } from 'path';

export default defineConfig({
  // Keep package imports intact. Bundling the declarations emits Capability twice.
  plugins: [dts({ entryRoot: 'src', pathsToAliases: false })],
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'XpertChatkitWebShared',
      fileName: 'index',
      formats: ['es'],
    },
    sourcemap: true,
    minify: false,
  },
});
