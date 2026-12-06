/**
 * গাছপালা ব্র্যান্ড অ্যাসেট জেনারেটর।
 *
 * লোগোর ভেক্টর জ্যামিতি নেওয়া হয়েছে "Splash screen · Canopy" ডিজাইন থেকে
 * (viewBox স্থানাঙ্ক, পাতার ঘূর্ণন কেন্দ্র 160,236)। এখান থেকে সব আইকন ও
 * স্প্ল্যাশ PNG তৈরি হয়:
 *
 *   node scripts/generate-brand-assets.mjs
 *
 * Outputs (assets/):
 *   icon.png                     1024² iOS / default icon (opaque, full-bleed)
 *   android-icon-foreground.png  1024² adaptive foreground (transparent, safe-zone framed)
 *   android-icon-monochrome.png  1024² Android 13+ themed icon (white silhouette)
 *   splash-icon.png              1024² native splash logo (transparent, design framing)
 *   splash-glow.png              840²  radial glow behind the logo (animated splash)
 *   favicon.png                  48²   web favicon
 *   brand/logo.svg               the mark as a standalone SVG
 */
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'assets');
mkdirSync(join(assets, 'brand'), { recursive: true });

export const BRAND = {
  background: '#222325',
  leafDark: '#0c7f49',
  leafVivid: '#1dbf73',
  leafLight: '#3fd08b',
};

// ── Mark geometry (design viewBox units) ───────────────────────────────
const SIDE_LEAF = 'M160 112 C196 142 196 202 160 236 C124 202 124 142 160 112 Z';
const CENTER_LEAF = 'M160 68 C206 108 206 192 160 236 C114 192 114 108 160 68 Z';
const VEIN = 'M160 230 L160 98';
const STEM = 'M160 262 L160 236';
const PIVOT = '160 236';

/** Full-colour mark. `veinColor` matches the background the mark sits on. */
function markColor(veinColor = BRAND.background) {
  return `
    <g transform="rotate(-44 ${PIVOT})"><path d="${SIDE_LEAF}" fill="${BRAND.leafDark}"/></g>
    <g transform="rotate(44 ${PIVOT})"><path d="${SIDE_LEAF}" fill="${BRAND.leafLight}"/></g>
    <path d="${CENTER_LEAF}" fill="${BRAND.leafVivid}"/>
    <path d="${VEIN}" stroke="${veinColor}" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path d="${STEM}" stroke="${BRAND.leafVivid}" stroke-width="10" stroke-linecap="round" fill="none"/>`;
}

/**
 * Single-colour silhouette for Android themed icons: the leaves merge, so the
 * centre leaf's outline and the vein are cut out to keep the three leaves legible.
 */
function markMono() {
  return `
    <defs>
      <mask id="cut" maskUnits="userSpaceOnUse" x="-200" y="-200" width="800" height="800">
        <rect x="-200" y="-200" width="800" height="800" fill="white"/>
        <path d="${CENTER_LEAF}" fill="none" stroke="black" stroke-width="8"/>
        <path d="${VEIN}" stroke="black" stroke-width="5" stroke-linecap="round"/>
      </mask>
    </defs>
    <g mask="url(#cut)" fill="#ffffff">
      <g transform="rotate(-44 ${PIVOT})"><path d="${SIDE_LEAF}"/></g>
      <g transform="rotate(44 ${PIVOT})"><path d="${SIDE_LEAF}"/></g>
      <path d="${CENTER_LEAF}"/>
    </g>
    <path d="${STEM}" stroke="#ffffff" stroke-width="10" stroke-linecap="round" fill="none"/>`;
}

// ── Measure the mark so every output is framed from its real bounds ────
function bbox() {
  const probe = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">${markColor()}</svg>`);
  const b = probe.getBBox();
  // stroke caps are not part of the geometric bbox: stem cap reaches y=267
  const bottom = Math.max(b.y + b.height, 262 + 5);
  return { x: b.x, y: b.y, width: b.width, height: bottom - b.y };
}
const B = bbox();
const cx = B.x + B.width / 2;
const cy = B.y + B.height / 2;

/** viewBox (square) that makes the mark's larger side `fraction` of the canvas. */
function framed(fraction) {
  const size = Math.max(B.width, B.height) / fraction;
  return `${cx - size / 2} ${cy - size / 2} ${size} ${size}`;
}

function svg(viewBox, body, background) {
  const bg = background ? `<rect x="-1000" y="-1000" width="3000" height="3000" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${bg}${body}</svg>`;
}

function render(name, svgText, px) {
  const png = new Resvg(svgText, { fitTo: { mode: 'width', value: px } }).render().asPng();
  writeFileSync(join(assets, name), png);
  console.log(`${name.padEnd(30)} ${px}×${px}  ${(png.length / 1024).toFixed(1)} KB`);
}

// iOS / default icon: matches the supplied artwork (mark ≈ 62% of the tile).
const ICON_VIEWBOX = framed(0.62);
render('icon.png', svg(ICON_VIEWBOX, markColor(), BRAND.background), 1024);
render('favicon.png', svg(ICON_VIEWBOX, markColor(), BRAND.background), 48);

// Android adaptive icon: keep the mark inside the 66/108 dp safe circle.
const ADAPTIVE_VIEWBOX = framed(0.5);
render('android-icon-foreground.png', svg(ADAPTIVE_VIEWBOX, markColor()), 1024);
render('android-icon-monochrome.png', svg(ADAPTIVE_VIEWBOX, markMono()), 1024);

// Native splash: the design's own framing (200 pt logo box = viewBox 40 50 240 240).
const SPLASH_VIEWBOX = '40 50 240 240';
render('splash-icon.png', svg(SPLASH_VIEWBOX, markColor()), 1024);

// Glow: design box inset -40 around the 200 pt logo → 280 pt, rendered @3x.
render(
  'splash-glow.png',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 280">
     <defs><radialGradient id="g" cx="50%" cy="50%" r="50%">
       <stop offset="0" stop-color="${BRAND.leafVivid}" stop-opacity="0.22"/>
       <stop offset="0.65" stop-color="${BRAND.leafVivid}" stop-opacity="0"/>
     </radialGradient></defs>
     <circle cx="140" cy="140" r="140" fill="url(#g)"/>
   </svg>`,
  840,
);

writeFileSync(join(assets, 'brand', 'logo.svg'), svg(SPLASH_VIEWBOX, markColor()) + '\n');
console.log('brand/logo.svg written; mark bbox', JSON.stringify(B));
