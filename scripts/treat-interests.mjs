#!/usr/bin/env node
/**
 * Interest tile image treatment.
 *
 * Drop raw photos in:  src/assets/interests/raw/
 *   running.(jpg|jpeg|png|heic|webp)
 *   guitar.(jpg|jpeg|png|heic|webp)
 *   travel.(jpg|jpeg|png|heic|webp)
 *
 * Run:  node scripts/treat-interests.mjs
 *
 * Output: public/interests/<name>.jpg  (+ @2x) and <name>.webp
 *
 * Treatment matches the site's dark charcoal + gold palette:
 *   - cover-crop to the tile's exact aspect ratio (16:9, 16:9, 5.49:1)
 *   - desaturate toward monochrome so color photos don't fight the theme
 *   - warm/gold duotone tint blended over the image
 *   - lift blacks slightly, deepen shadows, gentle contrast
 *   - bottom-to-top dark gradient baked in (so text always reads)
 *   - vignette
 */
import sharp from 'sharp';
import { readFileSync, existsSync } from 'fs';
import { readdir } from 'fs/promises';
import path from 'path';

const RAW_DIR = 'src/assets/interests/raw';
const OUT_DIR = 'public/interests';

// name -> tile spec (ratio = width/height, must match layout)
// Running & Guitar sit in portrait 4:5 tiles (match the portrait source photos).
// Travel is a full-width panoramic banner (matches the wide source panorama).
const TILES = {
  running: { ratio: 4 / 5, outWidth: 900,  label: 'Running', anchor: 'centre' },
  guitar:  { ratio: 4 / 5, outWidth: 900,  label: 'Guitar',  anchor: 'centre' },
  travel:  { ratio: 5 / 2, outWidth: 2400, label: 'Travel',  anchor: 'centre' },
};

// Theme
const GOLD = { r: 212, g: 160, b: 23 };
const TREATMENT = {
  saturation: 0.72,      // desaturate native colors
  goldStrength: 0.30,    // how strongly the gold tint blends in
  brightness: 0.92,      // slightly darken overall
  contrast: 1.06,
  shadowLift: 6,         // add a touch of lift to pure blacks
  gradientFrom: 0.78,    // darkness at bottom (text lives here)
  gradientTo: 0.10,      // darkness at top
  vignette: 0.35,
};

function findRaw(name) {
  for (const ext of ['jpg', 'jpeg', 'png', 'webp', 'heic', 'HEIC', 'JPG', 'JPEG', 'PNG']) {
    const p = path.join(RAW_DIR, `${name}.${ext}`);
    if (existsSync(p)) return p;
  }
  return null;
}

// Build a bottom->top dark gradient SVG overlay
function gradientSvg(w, h) {
  const { gradientFrom, gradientTo } = TREATMENT;
  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stop-color="#0a0a0a" stop-opacity="${gradientFrom}"/>
          <stop offset="0.55" stop-color="#0a0a0a" stop-opacity="${gradientTo}"/>
          <stop offset="1" stop-color="#0a0a0a" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="v" cx="0.5" cy="0.42" r="0.75">
          <stop offset="0.55" stop-color="#000" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity="${TREATMENT.vignette}"/>
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <rect width="100%" height="100%" fill="url(#v)"/>
    </svg>`
  );
}

// Gold tint as a solid overlay that we blend in "soft-light"/"overlay" style
function goldSvg(w, h, strength) {
  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="rgb(${GOLD.r},${GOLD.g},${GOLD.b})" fill-opacity="${strength}"/>
    </svg>`
  );
}

async function treat(name, spec, rawPath) {
  const outH = Math.round(spec.outWidth / spec.ratio);
  const outW = spec.outWidth;

  // 1. Base: cover-crop + desaturate + tone
  const base = await sharp(rawPath)
    .rotate() // respect EXIF orientation
    .resize(outW, outH, { fit: 'cover', position: spec.anchor })
    .modulate({ saturation: TREATMENT.saturation, brightness: TREATMENT.brightness })
    .linear(TREATMENT.contrast, TREATMENT.shadowLift) // contrast + shadow lift
    .toBuffer();

  // 2. Composite: gold tint (soft overlay via 'overlay' blend), then gradient + vignette
  const out = await sharp(base)
    .composite([
      { input: goldSvg(outW, outH, TREATMENT.goldStrength), blend: 'soft-light' },
      { input: gradientSvg(outW, outH), blend: 'over' },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();

  await sharp(out).toFile(path.join(OUT_DIR, `${name}.jpg`));
  await sharp(out).webp({ quality: 82 }).toFile(path.join(OUT_DIR, `${name}.webp`));

  // 3. @2x for retina
  await sharp(rawPath)
    .rotate()
    .resize(outW * 2, outH * 2, { fit: 'cover', position: spec.anchor })
    .modulate({ saturation: TREATMENT.saturation, brightness: TREATMENT.brightness })
    .linear(TREATMENT.contrast, TREATMENT.shadowLift)
    .composite([
      { input: goldSvg(outW * 2, outH * 2, TREATMENT.goldStrength), blend: 'soft-light' },
      { input: gradientSvg(outW * 2, outH * 2), blend: 'over' },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(path.join(OUT_DIR, `${name}@2x.jpg`));

  const meta = await sharp(out).metadata();
  console.log(`✓ ${name.padEnd(8)} ${outW}x${outH} (ratio ${spec.ratio.toFixed(2)})  +@2x  [${Math.round(out.length / 1024)}KB]`);
}

async function main() {
  if (!existsSync(RAW_DIR)) {
    console.error(`No raw dir: ${RAW_DIR}\nCreate it and drop running.jpg / guitar.jpg / travel.jpg inside.`);
    process.exit(1);
  }
  const files = await readdir(RAW_DIR);
  if (files.length === 0) {
    console.error(`No photos in ${RAW_DIR}. Add running / guitar / travel images.`);
    process.exit(1);
  }

  let did = 0;
  for (const [name, spec] of Object.entries(TILES)) {
    const raw = findRaw(name);
    if (!raw) { console.warn(`- skip ${name}: no source photo in ${RAW_DIR}`); continue; }
    await treat(name, spec, raw);
    did++;
  }
  if (!did) { console.error('No matching sources found. Name files running.*, guitar.*, travel.*'); process.exit(1); }
  console.log(`\nDone → ${OUT_DIR}/  (edit ${OUT_DIR} paths in src/pages/index.astro if names change)`);
}

main().catch(e => { console.error(e); process.exit(1); });
