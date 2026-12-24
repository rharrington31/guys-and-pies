// Turns each photo in src/assets/pies into a clean square: rotates it upright,
// crops to the center, limits it to 1200px and drops hidden camera data.
import { readdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const dir = 'src/assets/pies/';
for (const name of readdirSync(dir).filter((n) => n.endsWith('.jpg'))) {
  const meta = await sharp(dir + name).metadata();
  if (!meta.exif && !meta.xmp && !meta.iptc && meta.width === meta.height) continue;
  const upright = await sharp(dir + name).rotate().toBuffer({ resolveWithObject: true });
  const size = Math.min(1200, upright.info.width, upright.info.height);
  writeFileSync(dir + name, await sharp(upright.data).resize(size, size, { fit: 'cover' }).toColorspace('srgb').jpeg({ quality: 86 }).toBuffer());
  console.log(`Cleaned ${name}`);
}
