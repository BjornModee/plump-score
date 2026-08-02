/**
 * Renders the PWA icon set from an inline SVG. Dev-only — run `npm run icons`
 * when the mark changes; the PNGs are committed.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../public/icons');

/** @param {{bleed?: boolean}} options — maskable icons need padding for the safe zone. */
const mark = ({ bleed = false } = {}) => {
  const scale = bleed ? 0.68 : 1;
  const offset = (1 - scale) * 32;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" ${bleed ? '' : 'rx="14"'} fill="#17518c"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})">
    <rect x="16" y="12" width="32" height="40" rx="5" fill="#ffffff"/>
    <path d="M22 22h20M22 32h20M22 42h20" stroke="#d3dde9" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M19 45L45 19" stroke="#b3261e" stroke-width="5" stroke-linecap="round"/>
  </g>
</svg>`;
};

const targets = [
  { file: 'icon-192.png', size: 192, svg: mark() },
  { file: 'icon-512.png', size: 512, svg: mark() },
  { file: 'icon-maskable-512.png', size: 512, svg: mark({ bleed: true }) },
  { file: 'apple-touch-icon.png', size: 180, svg: mark() },
];

await mkdir(outDir, { recursive: true });

for (const { file, size, svg } of targets) {
  const png = await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(resolve(outDir, file), png);
  console.log(`${file}  ${size}×${size}  ${(png.length / 1024).toFixed(1)} kB`);
}
