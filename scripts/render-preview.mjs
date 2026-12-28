// Renders a visual proof sheet of Style 4 ("Espinas cromadas") across diverse strokes,
// symmetry modes, and stencil (black-on-white) output.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// Load ClipperLib via CommonJS require in Node.js (matches browser global in Electron)
const require = createRequire(import.meta.url);
const ClipperLib = require('clipper-lib');

const { setClipperLib } = await import('../src/core/clipper-adapter.js');
setClipperLib(ClipperLib);

const { generateChromeThorns } = await import('../src/core/styles/chrome-thorns.js');
const { buildSvgMarkup } = await import('../src/core/exporter.js');

const outDir = path.join(root, 'preview');
fs.mkdirSync(outDir, { recursive: true });

function makeSCurve() {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = 300 + Math.sin(t * Math.PI * 2.15 - 0.35) * 95 + (t - 0.5) * 20;
    const y = 115 + t * 470;
    pts.push({ x, y, p: 0.45 + 0.35 * Math.sin(t * Math.PI) });
  }
  return pts;
}

function makeStraight() {
  return [
    { x: 180, y: 120, p: 0.5 },
    { x: 420, y: 540, p: 0.65 },
  ];
}

function makeAngular() {
  return [
    { x: 250, y: 110, p: 0.5 },
    { x: 380, y: 230, p: 0.72 },
    { x: 215, y: 365, p: 0.68 },
    { x: 350, y: 505, p: 0.55 },
  ];
}

function makeArc() {
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const ang = -1.2 + t * 2.1;
    pts.push({ x: 230 + Math.cos(ang) * 155, y: 345 + Math.sin(ang) * 220, p: 0.6 });
  }
  return pts;
}

function makeSymWing() {
  return [
    { x: 300, y: 145, p: 0.5 },
    { x: 215, y: 220, p: 0.7 },
    { x: 165, y: 335, p: 0.65 },
    { x: 235, y: 465, p: 0.55 },
  ];
}

function makeSketchPath(pts) {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
}

const cases = [
  { name: 'curva-s', label: '1. Curva S (Blanco/Negro + boceto)', strokes: [{ id: 's1', points: makeSCurve() }], seed: 104, symmetry: 'none', params: { density: 62, thornLength: 70, thickness: 56, curvature: 66, ornaments: 68, glow: 16 }, bg: '#000000', fg: '#f6f8fb', stencil: false, showSketch: true },
  { name: 'linea-recta', label: '2. Línea recta (+ boceto)', strokes: [{ id: 's1', points: makeStraight() }], seed: 219, symmetry: 'none', params: { density: 60, thornLength: 70, thickness: 54, curvature: 66, ornaments: 62, glow: 16 }, bg: '#000000', fg: '#f6f8fb', stencil: false, showSketch: true },
  { name: 'zigzag', label: '3. Zigzag angular', strokes: [{ id: 's1', points: makeAngular() }], seed: 307, symmetry: 'none', params: { density: 64, thornLength: 74, thickness: 56, curvature: 70, ornaments: 72, glow: 18 }, bg: '#000000', fg: '#f6f8fb', stencil: false, showSketch: false },
  { name: 'simetria-v', label: '4. Simetría vertical', strokes: [{ id: 's1', points: makeSymWing() }], seed: 412, symmetry: 'vertical', params: { density: 58, thornLength: 68, thickness: 52, curvature: 68, ornaments: 65, glow: 16 }, bg: '#000000', fg: '#f6f8fb', stencil: false, showSketch: false },
  { name: 'plantilla', label: '5. Plantilla (Negro/Blanco)', strokes: [{ id: 's1', points: makeSCurve() }], seed: 104, symmetry: 'none', params: { density: 62, thornLength: 70, thickness: 56, curvature: 66, ornaments: 68, glow: 0 }, bg: '#ffffff', fg: '#000000', stencil: true, showSketch: false },
  { name: 'radial-4', label: '6. Simetría radial ×4', strokes: [{ id: 's1', points: makeArc().map(p => ({ x: p.x - 10, y: p.y - 30, p: p.p })) }], seed: 521, symmetry: 'radial-4', params: { density: 52, thornLength: 60, thickness: 48, curvature: 68, ornaments: 58, glow: 18 }, bg: '#000000', fg: '#f6f8fb', stencil: false, showSketch: false },
];

const cards = [];
for (const c of cases) {
  const t0 = performance.now();
  const art = generateChromeThorns({
    strokes: c.strokes,
    params: c.params,
    seed: c.seed,
    symmetry: c.symmetry,
    canvasSize: { width: 600, height: 700 },
  });
  const ms = (performance.now() - t0).toFixed(1);
  console.log(`${c.name}: ${art.stats.ringCount} rings in ${ms}ms`);

  let svg = buildSvgMarkup({
    artwork: art,
    width: 600,
    height: 700,
    bgColor: c.bg,
    fgColor: c.fg,
    stencilClean: c.stencil,
    title: c.label,
  });

  if (c.showSketch) {
    const sketchD = c.strokes.map((s) => makeSketchPath(s.points)).join(' ');
    const overlay = `\n  <path d="${sketchD}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 5" opacity="0.55"/>\n</svg>`;
    svg = svg.replace('</svg>', overlay);
  }

  fs.writeFileSync(path.join(outDir, `${c.name}.svg`), svg, 'utf8');
  cards.push({ label: `${c.label} (${ms} ms)`, svg, light: c.stencil });
}

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Style 4 — Espinas cromadas Preview Sheet</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0c0d10; color: #e5e7eb; font-family: system-ui, sans-serif; padding: 14px 18px; }
  h1 { font-size: 15px; font-weight: 600; letter-spacing: .04em; margin-bottom: 10px; color: #f3f4f6; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .card { border: 1px solid #262830; border-radius: 8px; overflow: hidden; background: #000; display: flex; flex-direction: column; }
  .card.light { background: #fff; border-color: #d4d4d8; }
  .card svg { display: block; width: 100%; height: 270px; object-fit: contain; }
  .cap { padding: 5px 9px; font-size: 11px; color: #a1a1aa; background: #14161b; border-top: 1px solid #262830; }
</style>
</head>
<body>
  <h1>DrawToSigilism — Estilo 4: Espinas cromadas (muestra procedural V2)</h1>
  <div class="grid">
    ${cards.map((k) => `<div class="card${k.light ? ' light' : ''}">${k.svg}<div class="cap">${k.label}</div></div>`).join('\n')}
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(outDir, 'sheet.html'), html, 'utf8');
console.log('Saved preview/sheet.html');
