// One picture sheet of every pie photo, cut into circles, for the Pie Stack game
import sharp from 'sharp';
import { stackPies, stackSheet } from '../../lib/site.js';

export async function GET() {
  const { columns, size } = stackSheet;
  const circle = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 1}"/></svg>`);
  const tiles = await Promise.all(stackPies.map(async (p, i) => ({
    input: await sharp(`src/assets/pies/${p.id}.jpg`).resize(size, size).composite([{ input: circle, blend: 'dest-in' }]).png().toBuffer(),
    left: (i % columns) * size,
    top: Math.floor(i / columns) * size,
  })));
  const sheet = sharp({ create: { width: columns * size, height: Math.ceil(tiles.length / columns) * size, channels: 4, background: '#0000' } });
  return new Response(await sheet.composite(tiles).webp({ quality: 78 }).toBuffer(), { headers: { 'Content-Type': 'image/webp' } });
}
