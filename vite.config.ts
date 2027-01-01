import { defineConfig } from 'vite';

/** every build gets a name; version.json next to the page carries the newest one (src/core/update.ts) */
const BUILD = new Date().toISOString();

export default defineConfig({
  // relative base so the build works from any sub-path (GitHub Pages: /<repo>/)
  base: './',
  // agent worktrees (.claude/worktrees, each with its own builds) and captured media live inside the repo: without
  // this, a build there (a new dist/index.html) full-reloads every open dev page
  server: { port: 5173, host: '127.0.0.1', watch: { ignored: ['**/.claude/**', '**/media/**', '**/dist*/**'] } },
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [{ name: 'version', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } }],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
