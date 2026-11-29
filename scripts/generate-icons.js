import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const publicIconsDir = path.resolve('public', 'icons');
if (!fs.existsSync(publicIconsDir)) {
  fs.mkdirSync(publicIconsDir, { recursive: true });
}

// 1. Official D.A ROYAL XPRESS Crest Icon SVG (Standard Square)
const standardIconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#181e2b" />
      <stop offset="50%" stop-color="#10141e" />
      <stop offset="100%" stop-color="#0a0c12" />
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF2A3" />
      <stop offset="35%" stop-color="#D4AF37" />
      <stop offset="70%" stop-color="#AA8214" />
      <stop offset="100%" stop-color="#F3C644" />
    </linearGradient>
    <filter id="goldGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Background Base with subtle border -->
  <rect width="512" height="512" rx="104" fill="url(#bgGrad)" />
  <rect x="8" y="8" width="496" height="496" rx="96" fill="none" stroke="url(#goldGrad)" stroke-width="6" opacity="0.8" />

  <!-- Royal Crest Shield Centered -->
  <g transform="translate(106, 56) scale(3.0)">
    <!-- Outer Shield -->
    <polygon points="50,4 92,26 92,72 50,96 8,72 8,26" fill="#0d1017" stroke="url(#goldGrad)" stroke-width="3" />
    <!-- Inner Shield Inset -->
    <polygon points="50,11 85,29 85,68 50,89 15,68 15,29" fill="#141923" stroke="#aa8214" stroke-width="1.2" opacity="0.6" />
    <!-- Crown -->
    <path d="M 28 40 L 35 22 L 50 33 L 65 22 L 72 40 Z" fill="url(#goldGrad)" />
    <!-- Center Monogram D.A -->
    <text x="50" y="65" font-family="'Cinzel', Georgia, serif" font-size="21" font-weight="bold" fill="url(#goldGrad)" text-anchor="middle" letter-spacing="1">D·A</text>
    <!-- Jewels -->
    <circle cx="50" cy="19" r="3.2" fill="#FFF2A3" />
    <circle cx="35" cy="22" r="2.6" fill="#FFF2A3" />
    <circle cx="65" cy="22" r="2.6" fill="#FFF2A3" />
    <text x="50" y="80" font-family="'Plus Jakarta Sans', sans-serif" font-size="6.5" font-weight="800" fill="#E2E8F0" text-anchor="middle" letter-spacing="1.5">ROYAL</text>
  </g>

  <!-- Bottom Brand Text -->
  <text x="256" y="415" font-family="'Cinzel', Georgia, serif" font-size="34" font-weight="900" fill="url(#goldGrad)" text-anchor="middle" letter-spacing="3.5">D.A ROYAL XPRESS</text>
  <text x="256" y="445" font-family="'Plus Jakarta Sans', sans-serif" font-size="14" font-weight="700" fill="#E2E8F0" text-anchor="middle" letter-spacing="3">ENTERPRISE SYSTEM</text>
  <text x="256" y="470" font-family="'Plus Jakarta Sans', sans-serif" font-size="11.5" font-weight="600" fill="#D4AF37" text-anchor="middle" letter-spacing="2">Learn • Build • Innovate</text>
</svg>
`;

// 2. Maskable Icon SVG (with 15% safe-zone margin all around)
const maskableIconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bgGradMask" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#181e2b" />
      <stop offset="50%" stop-color="#10141e" />
      <stop offset="100%" stop-color="#0a0c12" />
    </linearGradient>
    <linearGradient id="goldGradMask" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF2A3" />
      <stop offset="35%" stop-color="#D4AF37" />
      <stop offset="70%" stop-color="#AA8214" />
      <stop offset="100%" stop-color="#F3C644" />
    </linearGradient>
  </defs>

  <!-- Full-bleed background -->
  <rect width="512" height="512" fill="url(#bgGradMask)" />

  <!-- Shield scaled safely within central 75% circle -->
  <g transform="translate(131, 85) scale(2.5)">
    <polygon points="50,4 92,26 92,72 50,96 8,72 8,26" fill="#0d1017" stroke="url(#goldGradMask)" stroke-width="3.5" />
    <path d="M 28 40 L 35 22 L 50 33 L 65 22 L 72 40 Z" fill="url(#goldGradMask)" />
    <text x="50" y="65" font-family="'Cinzel', Georgia, serif" font-size="21" font-weight="bold" fill="url(#goldGradMask)" text-anchor="middle" letter-spacing="1">D·A</text>
    <circle cx="50" cy="19" r="3.2" fill="#FFF2A3" />
    <circle cx="35" cy="22" r="2.6" fill="#FFF2A3" />
    <circle cx="65" cy="22" r="2.6" fill="#FFF2A3" />
    <text x="50" y="80" font-family="'Plus Jakarta Sans', sans-serif" font-size="6.5" font-weight="800" fill="#E2E8F0" text-anchor="middle" letter-spacing="1.5">ROYAL</text>
  </g>

  <!-- Text inside safe zone -->
  <text x="256" y="380" font-family="'Cinzel', Georgia, serif" font-size="27" font-weight="900" fill="url(#goldGradMask)" text-anchor="middle" letter-spacing="2.5">D.A ROYAL XPRESS</text>
  <text x="256" y="410" font-family="'Plus Jakarta Sans', sans-serif" font-size="12" font-weight="700" fill="#E2E8F0" text-anchor="middle" letter-spacing="2">ENTERPRISE SYSTEM</text>
</svg>
`;

async function generate() {
  console.log('Generating official D.A ROYAL XPRESS PWA icons...');
  const svgBuffer = Buffer.from(standardIconSvg);
  const maskableSvgBuffer = Buffer.from(maskableIconSvg);

  fs.writeFileSync(path.resolve('public', 'icons', 'icon.svg'), standardIconSvg);

  // 192x192 PNG
  await sharp(svgBuffer)
    .resize(192, 192)
    .png()
    .toFile(path.resolve('public', 'icons', 'pwa-192x192.png'));

  // 512x512 PNG
  await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.resolve('public', 'icons', 'pwa-512x512.png'));

  // Maskable 512x512 PNG
  await sharp(maskableSvgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.resolve('public', 'icons', 'pwa-maskable-512x512.png'));

  // Apple Touch Icon (180x180 PNG)
  await sharp(svgBuffer)
    .resize(180, 180)
    .png()
    .toFile(path.resolve('public', 'icons', 'apple-touch-icon.png'));

  // Favicon 32x32 PNG
  await sharp(svgBuffer)
    .resize(32, 32)
    .png()
    .toFile(path.resolve('public', 'icons', 'favicon-32x32.png'));

  // Root favicon and apple touch icon for standard fallbacks
  await sharp(svgBuffer)
    .resize(180, 180)
    .png()
    .toFile(path.resolve('public', 'apple-touch-icon.png'));

  console.log('Successfully generated all PWA icons in /public/icons');
}

generate().catch(console.error);
