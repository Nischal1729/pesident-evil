import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import pkg from './package.json';

/** every build gets a name; version.json next to the page carries the newest one (src/core/update.ts) */
const BUILD = new Date().toISOString();

/** the rules and the campus by their contents: two players can only share a game when these agree (src/net/version.ts) */
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : [join(d, e.name)])).sort();
const RULES = ['sim', 'world', 'net'].reduce((h, d) => files(join(import.meta.dirname, 'src', d)).reduce((q, f) => q.update(readFileSync(f)), h), createHash('sha1')).digest('hex').slice(0, 10);

export default defineConfig({
  // relative base so the build works from any sub-path (GitHub Pages: /<repo>/)
  base: './',
  // agent worktrees (.claude/worktrees, each with its own builds) and captured media live inside the repo: without
  // this, a build there (a new dist/index.html) full-reloads every open dev page
  server: { port: 5173, host: '127.0.0.1', watch: { ignored: ['**/.claude/**', '**/media/**', '**/dist*/**'] } },
  define: { __BUILD__: JSON.stringify(BUILD), __RULES__: JSON.stringify(RULES), __VERSION__: JSON.stringify(pkg.version.replace(/\.0$/, '')) },
  plugins: [{ name: 'version', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } }],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
