// Builds the whole site into dist/. SITE_URL is where it will live: the deploy workflow passes the
// address GitHub Pages reports, so a custom domain needs no change here.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(here, 'dist');
const require = createRequire(import.meta.url);
const site = process.env.SITE_URL || 'http://localhost:4173/';

const load = async (file) => (await runnerImport(join(here, file), { configFile: false })).module;
const { createPages } = await load('src/pages.ts');
const { svgOf } = await load('../harvest-atlas-world/src/art.ts');
const { atlas } = await import('harvest-atlas');

const put = async (path, body) => {
  const file = join(dist, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, body);
};

await rm(dist, { recursive: true, force: true });
const pages = createPages(site);
const globe = await readFile(join(here, '../harvest-atlas-world/dist/index.html'), 'utf8');
const all = pages.all(globe);
for (const p of all) await put(join(p.path, 'index.html'), p.html);
await put('404.html', pages.notFound().html);
await put('sitemap.xml', pages.sitemap(all));
await put('robots.txt', pages.robots);
await put('data.json', JSON.stringify(atlas.data));
for (const { id } of atlas.produce()) await put(`assets/crops/${id}.svg`, svgOf(id));
await cp(join(here, 'static'), join(dist, 'assets'), { recursive: true });
for (const f of [
  '@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2',
  '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
])
  await cp(require.resolve(f), join(dist, 'assets', f.split('/').at(-1)));
console.log(`${all.length} pages for ${site}`);
