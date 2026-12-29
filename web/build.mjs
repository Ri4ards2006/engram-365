import { createHash } from 'node:crypto';
import { cpSync, existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const root = import.meta.dirname;
const out = join(root, '../server/web/dist');
const wasm = join(root, '../build/wasm/pemento.wasm');
if (!existsSync(wasm)) throw new Error('build/wasm/pemento.wasm fehlt, erst `make wasm` ausführen');

for (const f of readdirSync(out)) if (f !== '.gitkeep') rmSync(join(out, f), { recursive: true });
cpSync(join(root, 'public'), out, { recursive: true });
cpSync(wasm, join(out, 'pemento.wasm'));
await build({
  entryPoints: { app: join(root, 'src/main.ts'), 'app-css': join(root, 'src/style.css') },
  outdir: out,
  entryNames: '[name]',
  assetNames: '[name]',
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  loader: { '.woff2': 'file' },
});
cpSync(join(out, 'app-css.css'), join(out, 'app.css'));
rmSync(join(out, 'app-css.css'));

const files = readdirSync(out).filter((f) => f !== '.gitkeep').sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
await build({
  entryPoints: [join(root, 'src/sw.js')],
  outfile: join(out, 'sw.js'),
  minify: true,
  define: {
    __VERSION__: JSON.stringify(hash.digest('hex').slice(0, 12)),
    __FILES__: JSON.stringify(['/', ...files.filter((f) => f !== 'index.html').map((f) => `/${f}`)]),
  },
});
