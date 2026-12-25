import { defineConfig } from 'vite';

export default defineConfig({
  // Resolve the Pages subpath from this repository in CI, with the fork as local default.
  base: '/' + (process.env.GITHUB_REPOSITORY?.split('/')[1] || 'enter-gungeon-wiki-fork') + '/',
  server: {
    watch: {
      ignored: ['**/.vs/**', '**/.git/**'],
    },
  },
});