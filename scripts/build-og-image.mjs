#!/usr/bin/env node
/**
 * Builds the social preview image (Open Graph / Twitter card).
 * Output: public/og-image.png  (1200x630)
 *
 * Run: node scripts/build-og-image.mjs
 */
import sharp from 'sharp';

const W = 1200, H = 630;

const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="glow" cx="0.8" cy="0.2" r="0.9">
      <stop offset="0" stop-color="#D4A017" stop-opacity="0.18"/>
      <stop offset="0.6" stop-color="#D4A017" stop-opacity="0.05"/>
      <stop offset="1" stop-color="#D4A017" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f0f0f"/>
      <stop offset="1" stop-color="#1a1712"/>
    </linearGradient>
    <linearGradient id="rule" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#D4A017"/>
      <stop offset="1" stop-color="#9C6B30"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>

  <!-- Left accent bar -->
  <rect x="0" y="0" width="6" height="${H}" fill="url(#rule)"/>

  <!-- Eyebrow -->
  <text x="90" y="180" font-family="'Courier New', monospace" font-size="20"
        letter-spacing="6" fill="#D4A017">SECURITY &amp; SOFTWARE ENGINEERING LEADER</text>

  <!-- Name -->
  <text x="84" y="330" font-family="Georgia, 'Times New Roman', serif" font-size="128"
        font-weight="400" fill="#FAFAFA">Will Yi</text>

  <!-- Divider -->
  <rect x="90" y="380" width="120" height="3" fill="url(#rule)"/>

  <!-- Subtitle -->
  <text x="90" y="452" font-family="'Helvetica Neue', Arial, sans-serif" font-size="30"
        font-weight="300" fill="#b8a894">AI Platform Security · 18 years in software</text>

  <!-- Domain -->
  <text x="90" y="552" font-family="'Courier New', monospace" font-size="24"
        letter-spacing="4" fill="#9C6B30">WIYI.AI</text>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile('public/og-image.png');
console.log('✓ public/og-image.png (1200x630)');
