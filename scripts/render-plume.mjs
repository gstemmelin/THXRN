// Generates preview/plume.html showing Razor Plume (Style 5) across 3 poses + stencil B/N.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { setClipperLib } from '../src/core/clipper-adapter.js';
import { generatePlume } from '../src/core/styles/plume.js';
import { buildSvgMarkup } from '../src/core/exporter.js';

const require = createRequire(import.meta.url);
setClipperLib(require('clipper-lib'));

// 1) Diagonal sweeping quill curve centered cleanly inside 800×800
function diagQuillStroke() {
  const pts = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const x = 135 + t * 475 - Math.sin(t * Math.PI) * 58;
    const y = 665 - t * 465 - Math.sin(t * Math.PI) * 76;
    pts.push({ x, y, p: 0.52 + 0.32 * Math.sin(t * Math.PI) });
  }
  return [{ id: 'diag', kind: 'free', points: pts }];
}

// 2) Tall vertical S-curve
function vertSCurve() {
  const pts = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const x = 350 + Math.sin(t * Math.PI * 2 - 0.35) * 92;
    const y = 685 - t * 505;
    pts.push({ x, y, p: 0.55 + 0.25 * Math.sin(t * Math.PI) });
  }
  return [{ id: 'vert', kind: 'free', points: pts }];
}

// 3) Symmetric vertical wing pair
function wingStroke() {
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = 355 - Math.pow(t, 0.85) * 195;
    const y = 635 - t * 410 - Math.sin(t * Math.PI) * 42;
    pts.push({ x, y, p: 0.55 });
  }
  return [{ id: 'wing', kind: 'free', points: pts }];
}

const pDefault = { density: 62, thornLength: 68, thickness: 54, curvature: 74, ornaments: 68, glow: 0 };

const artDiag = generatePlume({ strokes: diagQuillStroke(), params: pDefault, seed: 707, canvasSize: { width: 800, height: 800 } });
const artDiag2 = generatePlume({ strokes: diagQuillStroke(), params: { ...pDefault, density: 58, ornaments: 72 }, seed: 719, canvasSize: { width: 800, height: 800 } });
const artVert = generatePlume({ strokes: vertSCurve(), params: pDefault, seed: 707, canvasSize: { width: 700, height: 800 } });
const artSym = generatePlume({ strokes: wingStroke(), params: { ...pDefault, density: 52, thornLength: 60 }, seed: 709, symmetry: 'vertical', canvasSize: { width: 800, height: 800 } });

const svg = (art, w, h, bg, fg, stencil = false) =>
  buildSvgMarkup({ artwork: art, width: w, height: h, bgColor: bg, fgColor: fg, stencilClean: stencil });

const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; padding: 0; overflow: hidden; background: #14161b; color: #eef1f6; font-family: "Segoe UI", sans-serif; }
  .wrap { padding: 14px 16px; }
  h2 { margin: 0 0 10px; font-size: 13px; font-weight: 600; letter-spacing: 0.03em; color: #cbd5e1; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .card { background: #000; border: 1px solid #2b303a; border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; }
  .card.light { background: #fff; }
  .card svg { width: 100%; height: 470px; display: block; }
  .cap { padding: 6px 10px; font-size: 11px; color: #9aa3b2; background: #1a1d24; border-top: 1px solid #2b303a; }
</style>
</head>
<body>
  <div class="wrap">
    <h2>Style 5: Pluma afilada / Razor Plume v2 — Preview (${artDiag.stats.ringCount} rings diag)</h2>
    <div class="grid">
      <div class="card">${svg(artDiag, 800, 800, '#000000', '#ffffff')}<div class="cap">1. Diagonal S — seed 707 (dark)</div></div>
      <div class="card light">${svg(artDiag2, 800, 800, '#ffffff', '#000000', true)}<div class="cap">2. Stencil B/N — seed 719</div></div>
      <div class="card">${svg(artVert, 700, 800, '#000000', '#ffffff')}<div class="cap">3. Vertical S — seed 707</div></div>
      <div class="card">${svg(artSym, 800, 800, '#000000', '#ffffff')}<div class="cap">4. Vertical mirror — seed 709</div></div>
    </div>
  </div>
</body>
</html>`;

fs.mkdirSync(path.resolve('preview'), { recursive: true });
fs.writeFileSync(path.resolve('preview/plume.html'), html, 'utf8');
console.log('Wrote preview/plume.html', {
  diag: artDiag.stats.ringCount,
  diag2: artDiag2.stats.ringCount,
  vert: artVert.stats.ringCount,
  sym: artSym.stats.ringCount,
});
