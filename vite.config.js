import { defineConfig } from 'vite';
import { lstat, realpath, unlink } from 'node:fs/promises';
import path from 'node:path';

// Keep the pre-existing QA capture in the source checkout, not in Pages assets.
// This only runs after Vite writes an actual build (never during dev/preview).
function excludeLocalCapture() {
  let config;
  return {
    name: 'exclude-local-debug-capture', apply: 'build',
    configResolved(value) { config = value; },
    async writeBundle(output) {
      if (!config.publicDir) return;
      const outputDir = await realpath(path.resolve(config.root, output.dir || config.build.outDir));
      const publicDir = await realpath(config.publicDir);
      // Do not unlink anything in the source public tree even with a custom outDir.
      const relative = path.relative(publicDir, outputDir);
      if (!relative || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep))) return;
      const target = path.join(outputDir, 'debug-shot.png');
      const f = await lstat(target).catch(e => { if (e.code !== 'ENOENT') throw e; });
      if (f?.isFile()) await unlink(target);
    },
  };
}

export default defineConfig({
  plugins: [excludeLocalCapture()],
  // Resolve the Pages subpath from this repository in CI, with the fork as local default.
  base: '/' + (process.env.GITHUB_REPOSITORY?.split('/')[1] || 'enter-gungeon-wiki-fork') + '/',
  server: {
    watch: {
      ignored: ['**/.vs/**', '**/.git/**'],
    },
  },
});