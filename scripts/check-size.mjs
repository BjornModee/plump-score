/**
 * Enforces the performance budget. Fails the build when the shipped JS or CSS
 * grows past what a phone at a card table should have to download.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');

const BUDGET = {
  '.js': 50 * 1024,
  '.css': 5 * 1024,
};

/** Precached-but-not-parsed service worker plumbing is not part of the app payload. */
const EXCLUDE = /(^|\/)(sw|workbox-[^/]+|registerSW)\.js$/;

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

const files = await walk(DIST);
const totals = { '.js': 0, '.css': 0 };
const rows = [];

for (const file of files) {
  const ext = extname(file);
  if (!(ext in totals)) continue;
  const rel = relative(DIST, file);
  if (EXCLUDE.test(rel)) continue;
  const gzipped = gzipSync(await readFile(file)).length;
  totals[ext] += gzipped;
  rows.push({ rel, gzipped });
}

rows.sort((a, b) => b.gzipped - a.gzipped);
for (const row of rows) {
  console.log(`  ${(row.gzipped / 1024).toFixed(2).padStart(7)} kB  ${row.rel}`);
}

let failed = false;
for (const [ext, budget] of Object.entries(BUDGET)) {
  const used = totals[ext];
  const share = ((used / budget) * 100).toFixed(0);
  const label = `${ext.slice(1).toUpperCase().padEnd(3)} ${(used / 1024).toFixed(2)} kB gzip / ${(budget / 1024).toFixed(0)} kB budget (${share}%)`;
  if (used > budget) {
    console.error(`✗ ${label}`);
    failed = true;
  } else {
    console.log(`✓ ${label}`);
  }
}

process.exit(failed ? 1 : 0);
