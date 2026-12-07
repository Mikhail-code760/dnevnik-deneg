// Проверка, что service worker кладёт в кэш все файлы приложения и ничего лишнего (design/, tests/, e2e/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
const list = JSON.parse(sw.match(/const PRECACHE = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const APP_DIRS = ['css', 'fonts', 'icons', 'js'];
const files = [...APP_DIRS.flatMap((d) => walk(join(ROOT, d))), join(ROOT, 'index.html'), join(ROOT, 'manifest.webmanifest')]
  .map((p) => './' + relative(ROOT, p));

test('каждый файл приложения есть в PRECACHE', () => {
  for (const f of files) assert.ok(list.includes(f), `нет в PRECACHE: ${f}`);
});
test('в PRECACHE нет лишнего и несуществующего', () => {
  for (const f of list) {
    if (f === './') continue;
    assert.ok(files.includes(f), `лишний или отсутствует: ${f}`);
    assert.ok(!f.startsWith('./design/') && !f.startsWith('./tests/'));
  }
});
test('версии совпадают: sw.js CACHE_VERSION = js/strings.js APP_VERSION', () => {
  const v1 = sw.match(/CACHE_VERSION = '([^']+)'/)[1];
  const v2 = readFileSync(join(ROOT, 'js/strings.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
  assert.equal(v1, v2);
});
test('приложение не ссылается на design/ и внешние CDN', () => {
  for (const f of files.filter((f) => /\.(js|css|html|webmanifest)$/.test(f))) {
    const src = readFileSync(join(ROOT, f), 'utf8');
    assert.ok(!/design\//.test(src.replace(/design\/mock\.html|design\/tokens\.css/g, '')), `ссылка на design/ в ${f}`);
    assert.ok(!/fonts\.googleapis|cdn\.|unpkg|jsdelivr/.test(src), `внешний CDN в ${f}`);
  }
});
test('CSP: только свои файлы, без внешних адресов', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /http-equiv="Content-Security-Policy" content="default-src 'self';/);
  for (const f of files.filter((x) => /\.(js|html|css|webmanifest)$/.test(x))) {
    const s = readFileSync(join(ROOT, f), 'utf8');
    assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(s), 'внешний адрес в ' + f);
  }
});
