import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: 'src/index.ts',
  target: 'node22.18',
  platform: 'node',
  fixedExtension: false,
  minify: true,
  // The package has no dependencies, so `npm create` downloads only one
  deps: { alwaysBundle: [/.*/], onlyBundle: false },
});
