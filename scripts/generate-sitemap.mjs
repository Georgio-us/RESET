import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalRedirect } from '../seo-routing.js';
import { scheduledRoute } from '../seo-release-runtime.js';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const origin = 'https://resetdigital.agency';
const locales = ['ru', 'uk', 'en', 'es'];
const queue = JSON.parse(await readFile(join(root, 'content/seo-release-queue.json'), 'utf8'));
// Build the pages available before scheduled releases. The server applies due releases on request.
const beforeReleases = new Date(0);

async function htmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(entry => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.isFile() && entry.name.endsWith('.html') ? [path] : [];
  }));
  return files.flat();
}

const urls = [];
for (const locale of locales) {
  for (const file of await htmlFiles(join(root, locale))) {
    const path = '/' + relative(root, file).split(sep).join('/').replace(/(?<=\/)index\.html$/, '');
    const html = await readFile(file, 'utf8');
    if (/<meta[^>]*name="(?:robots|googlebot)"[^>]*content="[^"]*\bnoindex\b/i.test(html)) continue;

    const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1];
    if (!canonical) throw new Error(`Missing canonical: ${file}`);
    if (canonical !== origin + path) continue;
    if (await canonicalRedirect(path, root) || scheduledRoute(queue, path, beforeReleases)) continue;
    urls.push(canonical);
  }
}

const entries = urls.sort().map(url => `  <url><loc>${url.replaceAll('&', '&amp;')}</loc></url>`);
await writeFile(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`);
console.log(`Sitemap: ${urls.length} indexable canonical URLs before scheduled releases.`);
