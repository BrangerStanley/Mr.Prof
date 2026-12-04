// Genera los PNG del icono a partir de public/icon.svg.
// Uso: node scripts/generate-icons.mjs
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'public', 'icon.svg'));

// Icono normal: el SVG ya ocupa todo el lienzo (recorte al borde).
const plain = (size) =>
  sharp(svg, { density: 300 }).resize(size, size).png().toBuffer();

// Maskable: zona segura del 80% -> el contenido debe vivir al 20% central.
const maskable = async (size) => {
  const inner = Math.round(size * 0.62);
  const glyph = await sharp(svg, { density: 300 })
    .resize(inner, inner)
    .png()
    .toBuffer();

  return sharp({
    create: { width: size, height: size, channels: 4, background: '#2c5f7c' },
  })
    .composite([{ input: glyph, gravity: 'centre' }])
    .png()
    .toBuffer();
};

const targets = [
  ['icon-192.png', () => plain(192)],
  ['icon-512.png', () => plain(512)],
  ['icon-maskable-512.png', () => maskable(512)],
  ['apple-touch-icon.png', () => plain(180)],
  ['favicon-32.png', () => plain(32)],
];

for (const [name, make] of targets) {
  const out = join(root, 'public', name);
  const buf = await make();
  writeFileSync(out, buf);
  console.log('✓', name, `${buf.length} bytes`);
}

console.log('Iconos generados en public/');
