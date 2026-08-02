/**
 * Guards the service worker's routing.
 *
 * This is a multi-page site. @vite-pwa/astro defaults `navigateFallback` to '/'
 * whenever the key is absent, which registers a catch-all NavigationRoute: every
 * navigation is then answered with the precached home page, so /game and /regler
 * silently render the home screen once the worker is installed. The build stays
 * perfectly valid, which is what makes it hard to spot.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');

async function walk(dir) {
  const out = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) out.push(...(await walk(path)));
    else out.push(path);
  }
  return out;
}

try {
  await stat(DIST);
} catch {
  console.error('dist/ saknas — kör `npm run build` först.');
  process.exit(1);
}

const sw = await readFile(join(DIST, 'sw.js'), 'utf8');
const problems = [];

if (sw.includes('NavigationRoute')) {
  problems.push(
    'sw.js registrerar en NavigationRoute. Med navigateFallback svarar varje\n' +
      '    navigering med startsidan — /game och /regler slutar fungera.\n' +
      '    Sätt `navigateFallback: undefined` explicit i astro.config.mjs.',
  );
}

// Resuming a game happens through /game?id=… — the id must not be part of the
// precache key, or the lookup misses and the page only works online.
if (!/ignoreURLParametersMatching:\[[^\]]*\^id\$/.test(sw)) {
  problems.push('sw.js ignorerar inte ?id= i precache-nycklarna — /game?id=… fungerar då inte offline.');
}

const pages = (await walk(DIST)).filter((file) => file.endsWith('.html'));
const precached = new Set(Array.from(sw.matchAll(/url:"([^"]*)"/g), (match) => match[1]));

for (const page of pages) {
  const rel = relative(DIST, page).split('\\').join('/');
  const key = rel === 'index.html' ? '/' : rel.replace(/\/index\.html$/, '');
  if (!precached.has(key)) {
    problems.push(`${rel} saknas i precachen (väntade nyckeln "${key}") — sidan blir oanvändbar offline.`);
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`✗ ${problem}`);
  process.exit(1);
}

console.log(`✓ PWA  ${pages.length} sidor precachade, ingen navigate-fallback som kapar navigeringar`);
