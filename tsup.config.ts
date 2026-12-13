import { defineConfig } from 'tsup';
export default defineConfig({
  entry: { stdio: 'src/stdio.ts', http: 'src/http.ts' },
  format: ['esm'],
  target: 'node20',
  platform: 'node',
  bundle: true,
  noExternal: [/.*/],
  clean: true,
  metafile: true,
  banner: { js: '#!/usr/bin/env node\nimport { createRequire } from "module"; const require = createRequire(import.meta.url);' },
});
