import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';

// Run before importing the game. A cached index can refer to a bundle that
// Pages removed during deployment, so the check must live in the HTML.
function freshGame(): Plugin {
  return {
    name: 'droplet-fresh-game',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const page = bundle['index.html'];
      if (page?.type !== 'asset' || typeof page.source !== 'string') this.error('Missing game page');
      const entryTag = /<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"[^>]*><\/script>/;
      const match = page.source.match(entryTag);
      if (!match) this.error('Missing game entry');
      const entry = match[1];
      const revision = createHash('sha256').update(page.source).digest('hex').slice(0, 16);
      this.emitFile({ type: 'asset', fileName: 'release.json', source: JSON.stringify({ revision, entry }) });
      page.source = page.source.replace(entryTag, () => `<script type="module">
        const here = new URL(location.href);
        const revision = ${JSON.stringify(revision)};
        let entry = ${JSON.stringify(entry)};
        async function start() {
          try {
            const manifest = new URL('./release.json', here);
            manifest.searchParams.set('check', Date.now());
            const response = await fetch(manifest, { cache: 'no-store', signal: AbortSignal.timeout(3500) });
            if (response.ok) {
              const latest = await response.json();
              if (/^[0-9a-f]{16}$/.test(latest.revision) && /^\\.\\/assets\\/[\\w.-]+\\.js$/.test(latest.entry)) {
                if (latest.revision !== revision && here.searchParams.get('build') !== latest.revision) {
                  here.searchParams.set('build', latest.revision);
                  location.replace(here);
                  return;
                }
                entry = latest.entry;
              }
            }
          } catch { /* Start the bundled game if the release check is unavailable. */ }
          try {
            for (const key of ['droplet-camera', 'droplet-perf', 'droplet.debug']) localStorage.removeItem(key);
          } catch { /* Storage can be disabled. */ }
          await import(new URL(entry, here).href);
        }
        await start();
      </script>`);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [freshGame()],
  build: { target: 'es2022' },
});
