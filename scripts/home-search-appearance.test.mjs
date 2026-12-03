import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file, encoding) => readFileSync(new URL('../' + file, import.meta.url), encoding);
const origin = 'https://resetdigital.agency';
const homes = ['ru', 'uk', 'en', 'es'];

test('homepage metadata preserves locale canonicals and reciprocal alternates', () => {
  const descriptions = new Set();
  for (const locale of homes) {
    const page = read(locale + '/index.html', 'utf8');
    assert.ok(page.includes('rel="canonical" href="' + origin + '/' + locale + '/"'));
    for (const alt of homes) assert.ok(page.includes('hreflang="' + alt + '" href="' + origin + '/' + alt + '/"'));
    assert.ok(page.includes('hreflang="x-default" href="' + origin + '/ru/"'));
    const title = page.match(/<title>([^<]+)<\/title>/)?.[1];
    const desc = page.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.match(title, /^RESET Digital - /);
    assert.ok(desc && !descriptions.has(desc));
    descriptions.add(desc);
    assert.ok(page.includes('property="og:site_name" content="RESET Digital"'));
    assert.ok(page.includes('property="og:title" content="' + title + '"'));
    assert.ok(page.includes('property="og:description" content="' + desc + '"'));
    assert.ok(page.includes('property="og:image" content="' + origin + '/assets/reset-social.jpg"'));
  }
});

test('the default home exposes one branded site identity and a 96px square icon', () => {
  for (const file of ['index.html','ru/index.html']) {
    const page = read(file, 'utf8');
    const data = [...page.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
      .map(([, json]) => JSON.parse(json)).filter(value => value['@type'] === 'WebSite');
    assert.equal(data.length, 1);
    assert.equal(data[0].name, 'RESET Digital');
    assert.equal(data[0].url, origin + '/ru/');
    assert.ok(page.includes('<link rel="icon" href="/favicon.png" type="image/png" sizes="96x96"'));
  }
  const icon = read('favicon.png');
  assert.equal(icon.toString('ascii', 12, 16), 'IHDR');
  assert.equal(icon.readUInt32BE(16), 96);
  assert.equal(icon.readUInt32BE(20), 96);
  assert.equal(read('favicon.ico').readUInt16LE(2), 1);
  assert.equal(read('assets/reset-social.jpg').readUInt16BE(0), 0xffd8);
});
