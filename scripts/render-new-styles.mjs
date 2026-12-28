// Visual proof sheet comparing new styles Red (image 2) & Eclipse (images 1, 3, 4)
// on dark and light backgrounds plus vertical symmetry!
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const { setClipperLib } = await import('../src/core/clipper-adapter.js');
setClipperLib(require('clipper-lib'));

const { generateSilkWeb } = await import('../src/core/styles/silk-web.js');
const { generateEclipse } = await import('../src/core/styles/eclipse.js');
const { buildSvgMarkup } = await import('../src/core/exporter.js');

const outDir = path.join(root, 'preview');
fs.mkdirSync(outDir, { recursive: true });

function makeDiagonalS() {
  const pts = [];
  for (let i = 0; i <= 38; i++) {
    const t = i / 38;
    pts.push({
      x: 410 - t * 210 + Math.sin(t * Math.PI * 2.1 - 0.3) * 58,
      y: 120 + t * 440,
      p: 0.45 + 0.35 * Math.sin(t * Math.PI),
    });
  }
  return [{ id: 's1', points: pts }];
}

const s = makeDiagonalS();
const t0 = performance.now();
const red = generateSilkWeb({ strokes: s, seed: 404, params: { density: 62, thornLength: 68, thickness: 48, curvature: 74, ornaments: 68, glow: 0 }, canvasSize: { width: 600, height: 700 } });
const msRed = (performance.now() - t0).toFixed(1);

const t1 = performance.now();
const ecl = generateEclipse({ strokes: s, seed: 505, params: { density: 64, thornLength: 68, thickness: 48, curvature: 74, ornaments: 72, glow: 0 }, canvasSize: { width: 600, height: 700 } });
const msEcl = (performance.now() - t1).toFixed(1);

const eclSym = generateEclipse({ strokes: s, seed: 505, symmetry: 'vertical', params: { density: 58, thornLength: 58, thickness: 46, curvature: 74, ornaments: 68, glow: 0 }, canvasSize: { width: 600, height: 700 } });

console.log(`red: ${red.stats.ringCount} rings (${msRed}ms), eclipse: ${ecl.stats.ringCount} rings (${msEcl}ms)`);

const cards = [
  { label: `Red — Oscuro (${msRed} ms)`, light: false, svg: buildSvgMarkup({ artwork: red, width: 600, height: 700, bgColor: '#000000', fgColor: '#f6f8fb' }) },
  { label: 'Red — Blanco / Negro (ref. img 2)', light: true, svg: buildSvgMarkup({ artwork: red, width: 600, height: 700, bgColor: '#ffffff', fgColor: '#0a0b0e', stencilClean: true }) },
  { label: `Eclipse — Oscuro (${msEcl} ms)`, light: false, svg: buildSvgMarkup({ artwork: ecl, width: 600, height: 700, bgColor: '#000000', fgColor: '#f6f8fb' }) },
  { label: 'Eclipse — Blanco / Negro (ref. img 1/3/4)', light: true, svg: buildSvgMarkup({ artwork: ecl, width: 600, height: 700, bgColor: '#ffffff', fgColor: '#0a0b0e', stencilClean: true }) },
];

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#0c0d10;color:#e5e7eb;font-family:system-ui,sans-serif;padding:12px 16px}
  h1{font-size:14px;font-weight:600;margin-bottom:10px}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
  .card{border:1px solid #262830;border-radius:7px;overflow:hidden;background:#000;display:flex;flex-direction:column}
  .card.light{background:#fff;border-color:#d4d4d8}
  .card svg{display:block;width:100%;height:560px;object-fit:contain}
  .cap{padding:6px 9px;font-size:11px;color:#a1a1aa;background:#14161b;border-top:1px solid #262830}
</style></head><body>
  <h1>DrawToSigilism — Nuevos estilos: Red orgánica (img 2) &amp; Eclipse (imgs 1, 3 y 4)</h1>
  <div class="grid">${cards.map((c) => `<div class="card${c.light ? ' light' : ''}">${c.svg}<div class="cap">${c.label}</div></div>`).join('\n')}</div>
</body></html>`;

fs.writeFileSync(path.join(outDir, 'new-styles.html'), html, 'utf8');
console.log('Saved preview/new-styles.html');
