/** @format */

import { builtinModules } from 'module';
import { resolve } from 'path';

import dts from 'unplugin-dts/vite';
import { defineConfig } from 'vite';

const nodeBuiltins = [...builtinModules, ...builtinModules.map(m => `node:${m}`)];

export default defineConfig(({ mode }) => {
  if (mode === 'cli') {
    return {
      ssr: {
        target: 'node',
        noExternal: true,
      },
      build: {
        ssr: resolve(__dirname, 'src/cli/index.ts'),
        outDir: 'dist/cli',
        target: 'node20',
        minify: false,
        emptyOutDir: true,
        cssCodeSplit: false,
        // Inline the bundled default scaffold icon (≤2 MB) as a base64 data URL
        // so the CJS CLI never has to resolve an asset path at runtime.
        assetsInlineLimit: 4_194_304,
        rollupOptions: {
          input: resolve(__dirname, 'src/cli/index.ts'),
          external: nodeBuiltins,
          output: {
            format: 'cjs',
            entryFileNames: 'cli.js',
            banner: '#!/usr/bin/env node',
          },
        },
      },
    };
  }

  return {
    build: {
      lib: {
        entry: resolve(__dirname, 'src/index.ts'),
        formats: ['es', 'cjs'],
        fileName: 'index',
      },
      minify: true,
    },
    plugins: [dts({ entryRoot: 'src', exclude: ['src/cli/**', '**/*.spec.ts'] })],
  };
});
