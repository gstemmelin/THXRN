// Generates bespoke high-resolution HTML plates from the REAL THXRN v1.15.0 procedural engine
// for the GitHub README (saved under docs/assets/ — kept outside package.json build.files).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { setClipperLib } from '../src/core/clipper-adapter.js';
import { STYLES, generateArtwork } from '../src/core/styles/index.js';
import { buildSvgMarkup } from '../src/core/exporter.js';

const require = createRequire(import.meta.url);
setClipperLib(require('clipper-lib'));

const OUT_PLATES = path.resolve(process.env.README_PLATES_DIR || 'docs/.plates');
const OUT_ASSETS = path.resolve('docs/assets');
fs.mkdirSync(OUT_PLATES, { recursive: true });
fs.mkdirSync(OUT_ASSETS, { recursive: true });

// Read official custom icon PNG as data URL for seamless luminance-keyed hero artwork
const icon2B64 = fs.readFileSync(path.resolve('assets/icon2.png')).toString('base64');
const icon2Url = `data:image/png;base64,${icon2B64}`;

// --- Reusable parametric strokes ---
function makeSCurve(cx = 300, h = 440, cy = 300, amp = 78, n = 34) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({
      x: cx + Math.sin(t * Math.PI * 2 - 0.35) * amp,
      y: cy - h * 0.5 + t * h,
      p: 0.48 + 0.38 * Math.sin(t * Math.PI),
    });
  }
  return [{ id: 's1', kind: 'free', points: pts }];
}

function makeDiagQuill(w = 600, h = 600) {
  const pts = [];
  for (let i = 0; i <= 34; i++) {
    const t = i / 34;
    pts.push({
      x: w * 0.17 + t * (w * 0.65) - Math.sin(t * Math.PI) * (w * 0.085),
      y: h * 0.84 - t * (h * 0.63) - Math.sin(t * Math.PI) * (h * 0.105),
      p: 0.52 + 0.34 * Math.sin(t * Math.PI),
    });
  }
  return [{ id: 'd1', kind: 'free', points: pts }];
}

function makeWingStroke(cx = 600, cy = 300, dir = 1) {
  const pts = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    pts.push({
      x: cx + dir * (22 + Math.pow(t, 0.88) * 320),
      y: cy + 165 - t * 340 - Math.sin(t * Math.PI) * 38,
      p: 0.55 + 0.25 * Math.sin(t * Math.PI),
    });
  }
  return [{ id: `w${dir}`, kind: 'free', points: pts }];
}

function makeCrossingPlumeStrokes() {
  const s1 = [];
  const s2 = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    s1.push({ x: 145 + t * 310, y: 115 + t * 345 + Math.sin(t * Math.PI) * 36, p: 0.56 });
    s2.push({ x: 235 + t * 310, y: 105 + t * 345 + Math.sin(t * Math.PI) * 36, p: 0.56 });
  }
  return [
    { id: 'c1', kind: 'free', points: s1 },
    { id: 'c2', kind: 'free', points: s2 },
  ];
}

function makeSymBaseStroke() {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push({
      x: 200 + 28 + Math.sin(t * Math.PI * 1.4 - 0.1) * 44 + t * 56,
      y: 200 - 115 + t * 105,
      p: 0.52 + 0.26 * Math.sin(t * Math.PI),
    });
  }
  return [{ id: 'sym1', kind: 'free', points: pts }];
}

function makeSymNoneStroke() {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push({
      x: 155 + Math.sin(t * Math.PI * 1.9 - 0.3) * 52,
      y: 72 + t * 256,
      p: 0.52 + 0.28 * Math.sin(t * Math.PI),
    });
  }
  return [{ id: 'sn1', kind: 'free', points: pts }];
}

// Compute tight viewBox around artwork rings for optical framing
function getTightViewBox(artwork, pad = 24, minW = 220, minH = 220) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const layer of artwork.layers || []) {
    for (const ring of layer.rings || []) {
      for (const pt of ring) {
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }
    }
  }
  if (!Number.isFinite(minX)) return `0 0 ${minW} ${minH}`;
  let w = maxX - minX + pad * 2;
  let h = maxY - minY + pad * 2;
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  w = Math.max(w, minW);
  h = Math.max(h, minH);
  return `${(cx - w * 0.5).toFixed(1)} ${(cy - h * 0.5).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
}

// Build SVG string with tight viewBox override & exact fill color
function renderSvg(artwork, { fg = '#f6f8fb', bg = 'transparent', transparent = true, stencil = false, pad = 24, w = 600, h = 600, viewBox = null, extraDefs = '', extraContent = '', glow = false } = {}) {
  const raw = buildSvgMarkup({
    artwork,
    width: w,
    height: h,
    fgColor: fg,
    bgColor: bg === 'transparent' ? '#000000' : bg,
    transparent,
    stencilClean: stencil,
    includeGlow: glow,
  });
  const vb = viewBox || getTightViewBox(artwork, pad, 160, 160);
  return raw
    .replace(/<\?xml[^>]*>\s*/, '')
    .replace(/viewBox="[^"]*"/, `viewBox="${vb}" preserveAspectRatio="xMidYMid meet"`)
    .replace(/width="[^"]*" height="[^"]*"/, 'width="100%" height="100%"')
    .replace('</svg>', `${extraContent}</svg>`)
    .replace('<title>', `${extraDefs}<title>`);
}

function baseCss(w, h) {
  return `
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0;
      width: ${w}px; height: ${h}px;
      overflow: hidden;
      background: #07080b;
      color: #f3f5f8;
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .grid-bg {
      position: absolute; inset: 0;
      background-image:
        linear-gradient(to right, rgba(255,255,255,0.032) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255,255,255,0.032) 1px, transparent 1px);
      background-size: 48px 48px;
      mask-image: radial-gradient(ellipse 88% 82% at 50% 50%, #000 35%, transparent 100%);
      -webkit-mask-image: radial-gradient(ellipse 88% 82% at 50% 50%, #000 35%, transparent 100%);
    }
    .mono { font-family: "Cascadia Code", "Consolas", ui-monospace, monospace; }
  `;
}

const manifest = [];

// =========================================================================
// 1. HERO BANNER (1600 x 540)
// =========================================================================
{
  const W = 1600, H = 540;
  // Generate flanking subtle procedural Chrome Thorns & Razor Plume flourishes
  const leftFlankStroke = [{
    id: 'lf', kind: 'free',
    points: Array.from({ length: 28 }, (_, i) => {
      const t = i / 27;
      return { x: 65 + Math.sin(t * Math.PI * 1.65) * 78 + t * 52, y: 495 - t * 440, p: 0.5 + 0.35 * Math.sin(t * Math.PI) };
    }),
  }];
  const flankArt = generateArtwork({
    styleId: 'chrome-thorns',
    strokes: leftFlankStroke,
    params: { density: 58, thornLength: 76, thickness: 48, curvature: 70, ornaments: 72, glow: 0 },
    seed: 412,
    symmetry: 'vertical',
    overlapMode: 'solid',
    canvasSize: { width: W, height: H },
  });
  const flankSvg = renderSvg(flankArt, {
    fg: '#dce4f0', transparent: true, viewBox: `0 0 ${W} ${H}`, w: W, h: H, glow: false,
  });

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(W, H)}
    .stage {
      position: relative; width: ${W}px; height: ${H}px;
      background:
        radial-gradient(ellipse 62% 76% at 50% 48%, rgba(26, 32, 46, 0.72) 0%, rgba(10, 12, 17, 0.94) 55%, #06070a 100%);
      border: 1px solid rgba(255,255,255,0.10);
      overflow: hidden;
    }
    .flank {
      position: absolute; inset: 0; opacity: 0.14;
      mask-image: linear-gradient(to right, #000 0%, transparent 22%, transparent 78%, #000 100%);
      -webkit-mask-image: linear-gradient(to right, #000 0%, transparent 22%, transparent 78%, #000 100%);
    }
    .wing-bg {
      position: absolute; left: 50%; top: 48%;
      width: 940px; height: 705px;
      transform: translate(-50%, -52%);
      opacity: 0.24;
      mix-blend-mode: screen;
      filter: drop-shadow(0 0 28px rgba(210, 225, 255, 0.16));
      pointer-events: none;
    }
    .corner {
      position: absolute; width: 22px; height: 22px;
      border-color: rgba(255,255,255,0.28); border-style: solid; border-width: 0;
    }
    .c-tl { top: 22px; left: 22px; border-top-width: 1.5px; border-left-width: 1.5px; }
    .c-tr { top: 22px; right: 22px; border-top-width: 1.5px; border-right-width: 1.5px; }
    .c-bl { bottom: 22px; left: 22px; border-bottom-width: 1.5px; border-left-width: 1.5px; }
    .c-br { bottom: 22px; right: 22px; border-bottom-width: 1.5px; border-right-width: 1.5px; }
    .meta-top {
      position: absolute; top: 30px; left: 56px; right: 56px;
      display: flex; justify-content: space-between; align-items: center;
      font-size: 11.5px; letter-spacing: 0.16em; text-transform: uppercase;
      color: rgba(186, 198, 218, 0.62);
    }
    .dot-live {
      display: inline-block; width: 6px; height: 6px; border-radius: 50%;
      background: #e2e8f0; margin-right: 9px; vertical-align: 1px;
      box-shadow: 0 0 8px rgba(255,255,255,0.65);
    }
    .center {
      position: relative; z-index: 5; height: 100%;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding-top: 10px;
    }
    .emblem-badge {
      width: 82px; height: 82px; border-radius: 20px;
      background: linear-gradient(160deg, rgba(28,33,44,0.92), rgba(8,9,13,0.98));
      border: 1px solid rgba(255,255,255,0.18);
      box-shadow: 0 18px 46px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.14);
      display: grid; place-items: center;
      margin-bottom: 20px; overflow: hidden;
    }
    .emblem-badge img {
      width: 72px; height: 54px; object-fit: cover; object-position: center 38%;
      mix-blend-mode: lighten;
      filter: contrast(1.25) brightness(1.08);
    }
    h1 {
      margin: 0;
      font-size: 112px; font-weight: 800; line-height: 0.92;
      letter-spacing: 0.28em; text-indent: 0.28em;
      background: linear-gradient(180deg, #ffffff 10%, #d8e1ee 58%, #7d8da6 100%);
      -webkit-background-clip: text; background-clip: text; color: transparent;
      filter: drop-shadow(0 6px 26px rgba(0,0,0,0.85));
    }
    .sub {
      margin-top: 18px;
      font-size: 19px; font-weight: 400; letter-spacing: 0.10em;
      color: #c7d1e0;
    }
    .pills {
      margin-top: 28px;
      display: flex; align-items: center; gap: 10px;
    }
    .pill {
      padding: 6px 14px; border-radius: 999px;
      background: rgba(18, 22, 30, 0.82);
      border: 1px solid rgba(255,255,255,0.14);
      font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase;
      color: #d6deea;
    }
    .pill.accent {
      background: #f6f8fb; color: #090b10; border-color: #f6f8fb; font-weight: 700;
    }
    .reg {
      position: absolute; bottom: 24px; left: 56px; right: 56px;
      display: flex; justify-content: space-between;
      font-size: 10.5px; letter-spacing: 0.14em; color: rgba(186, 198, 218, 0.68);
    }
  </style></head><body>
    <div class="stage">
      <div class="grid-bg"></div>
      <div class="flank">${flankSvg}</div>
      <img class="wing-bg" src="${icon2Url}" alt="">
      <div class="corner c-tl"></div><div class="corner c-tr"></div>
      <div class="corner c-bl"></div><div class="corner c-br"></div>
      <div class="meta-top mono">
        <span><span class="dot-live"></span>ELECTRON 35 · CLIPPERLIB · SVG</span>
        <span>00 · STUDIO // WINDOWS X64</span>
      </div>
      <div class="center">
        <div class="emblem-badge"><img src="${icon2Url}" alt="THXRN emblem"></div>
        <h1>THXRN</h1>
        <div class="sub">Procedural Cybersigilism &amp; Neotribal Vector Studio</div>
        <div class="pills mono">
          <span class="pill accent">v1.15.0</span>
          <span class="pill">5 Styles</span>
          <span class="pill">100% Offline</span>
          <span class="pill">Zero AI</span>
          <span class="pill">EN / ES</span>
        </div>
      </div>
      <div class="reg mono">
        <span>DRAW → TRANSFORM → STENCIL / SVG / 4× PNG</span>
        <span>SOLID &amp; CUTOUT OVERLAP · FREE TRANSFORM</span>
      </div>
    </div>
  </body></html>`;

  const htmlPath = path.join(OUT_PLATES, 'hero-banner.html');
  fs.writeFileSync(htmlPath, html, 'utf8');
  manifest.push({ name: 'hero-banner.png', htmlPath, width: W, height: H, scale: 1 });
}

// =========================================================================
// 2. FIVE PROCEDURAL STYLES GALLERY (1600 x 920) — 3 top + 2 wide bottom
// =========================================================================
{
  const W = 1600, H = 920;
  const specs = [
    {
      id: 'gothic-filigree', num: '01', title: 'Gothic Filigree', es: 'Filigrana gótica',
      desc: 'Double-outline S-scrolls, spiral volutes, scythe leaves & central gothic cross medallion',
      seed: 202, params: { density: 62, thornLength: 68, thickness: 48, curvature: 74, ornaments: 72, glow: 0 },
      strokes: makeSCurve(300, 440, 300, 74), wide: false,
    },
    {
      id: 'chrome-thorns', num: '02', title: 'Chrome Thorns', es: 'Espinas cromadas',
      desc: 'Aggressive long needles, sharp acute hooks, arched loops & carved metallic slits',
      seed: 404, params: { density: 64, thornLength: 74, thickness: 56, curvature: 68, ornaments: 70, glow: 0 },
      strokes: makeSCurve(300, 440, 300, 82), wide: false,
    },
    {
      id: 'silk-web', num: '03', title: 'Silk Web', es: 'Red orgánica',
      desc: 'Hollow cellular meniscus network with sweeping whisper-thin circular C-arcs',
      seed: 508, params: { density: 62, thornLength: 70, thickness: 50, curvature: 76, ornaments: 70, glow: 0 },
      strokes: makeSCurve(300, 440, 300, 74), wide: false,
    },
    {
      id: 'eclipse', num: '04', title: 'Eclipse', es: 'Eclipse',
      desc: 'Craggy serrated crescent crown, pierced organic lunar rings & hanging gothic pendulum',
      seed: 612, params: { density: 64, thornLength: 68, thickness: 50, curvature: 74, ornaments: 74, glow: 0 },
      strokes: makeSCurve(300, 440, 300, 78), wide: true,
    },
    {
      id: 'plume', num: '05', title: 'Razor Plume', es: 'Pluma afilada',
      desc: 'Bare sweeping quill tail, tangent flame blades, sickle arches & concave diamond hubs',
      seed: 707, params: { density: 62, thornLength: 68, thickness: 56, curvature: 74, ornaments: 68, glow: 0 },
      strokes: makeDiagQuill(600, 600), wide: true,
    },
  ];

  const rendered = specs.map((sp) => {
    const t0 = performance.now();
    const art = generateArtwork({
      styleId: sp.id, strokes: sp.strokes, params: sp.params,
      seed: sp.seed, symmetry: 'none', overlapMode: 'solid',
      canvasSize: { width: 600, height: 600 },
    });
    const ms = Math.round(performance.now() - t0);
    const darkSvg = renderSvg(art, { fg: '#f6f8fb', transparent: true, pad: 28, w: 600, h: 600 });
    const lightSvg = renderSvg(art, { fg: '#0a0b0e', bg: '#f8fafc', transparent: false, stencil: true, pad: 22, w: 600, h: 600 });
    return { ...sp, ms, rings: art.stats.ringCount, darkSvg, lightSvg };
  });

  const cardHtml = (item) => `
    <div class="card">
      <div class="art">
        <div class="art-grid"></div>
        <div class="svg-main">${item.darkSvg}</div>
        <div class="stencil-pip" title="Clean Stencil B/W">${item.lightSvg}</div>
        <span class="idx mono">${item.num}</span>
        <span class="stat mono">${item.rings} rings · ${item.ms} ms</span>
      </div>
      <div class="cap">
        <div class="cap-top">
          <span class="title">${item.title}</span>
          <span class="es">${item.es}</span>
        </div>
        <div class="desc">${item.desc}</div>
      </div>
    </div>`;

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(W, H)}
    .wrap {
      width: ${W}px; height: ${H}px; padding: 30px 34px 28px;
      background: #08090d; border: 1px solid rgba(255,255,255,0.09);
      display: flex; flex-direction: column; gap: 18px;
    }
    .hdr { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(255,255,255,0.09); padding-bottom: 12px; }
    .hdr-title { font-size: 16px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #f3f5f8; }
    .hdr-sub { font-size: 12px; color: #8c98ab; letter-spacing: 0.06em; }
    .row3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; height: 390px; }
    .row2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; height: 390px; }
    .card {
      background: #0e1016; border: 1px solid rgba(255,255,255,0.10); border-radius: 12px;
      overflow: hidden; display: flex; flex-direction: column; height: 390px;
    }
    .art {
      position: relative; height: 316px; flex: none;
      background: radial-gradient(circle at 50% 50%, #0b0d13 0%, #020304 100%);
      overflow: hidden;
    }
    .art-grid {
      position: absolute; inset: 0;
      background-image:
        linear-gradient(to right, rgba(255,255,255,0.025) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255,255,255,0.025) 1px, transparent 1px);
      background-size: 36px 36px;
    }
    .svg-main { position: absolute; inset: 18px 20px 20px 20px; display: block; }
    .svg-main svg { width: 100%; height: 100%; display: block; }
    .stencil-pip {
      position: absolute; right: 12px; bottom: 12px;
      width: 66px; height: 66px; border-radius: 8px;
      background: #f8fafc; border: 1px solid rgba(255,255,255,0.35);
      box-shadow: 0 6px 18px rgba(0,0,0,0.65);
      padding: 4px; overflow: hidden;
    }
    .stencil-pip svg { width: 100%; height: 100%; display: block; }
    .idx {
      position: absolute; left: 13px; top: 11px;
      font-size: 11px; font-weight: 700; letter-spacing: 0.12em;
      color: rgba(255,255,255,0.85);
      padding: 2px 7px; border-radius: 5px;
      background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.12);
    }
    .stat {
      position: absolute; left: 13px; bottom: 12px;
      font-size: 10px; color: rgba(164, 178, 198, 0.72);
      letter-spacing: 0.04em;
    }
    .cap {
      padding: 12px 15px 13px; background: #12151d;
      border-top: 1px solid rgba(255,255,255,0.08);
    }
    .cap-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .title { font-size: 15px; font-weight: 700; color: #f6f8fb; letter-spacing: 0.02em; }
    .es { font-size: 11.5px; color: #7e8b9f; font-style: italic; }
    .desc { margin-top: 4px; font-size: 11.8px; color: #a1aec2; line-height: 1.38; }
  </style></head><body>
    <div class="wrap">
      <div class="hdr">
        <span class="hdr-title">05 Procedural Styles · Dark Mode + Stencil Inset</span>
        <span class="hdr-sub mono">GENERATED LIVE BY THXRN v1.15.0 ENGINE · NO AI</span>
      </div>
      <div class="row3">${rendered.slice(0, 3).map(cardHtml).join('')}</div>
      <div class="row2">${rendered.slice(3, 5).map(cardHtml).join('')}</div>
    </div>
  </body></html>`;

  const htmlPath = path.join(OUT_PLATES, 'styles-showcase.html');
  fs.writeFileSync(htmlPath, html, 'utf8');
  manifest.push({ name: 'styles-showcase.png', htmlPath, width: W, height: H, scale: 1 });
}

// =========================================================================
// 3. PIPELINE: SKETCH -> PROCEDURAL SPINE -> CLEAN STENCIL (1600 x 470)
// =========================================================================
{
  const W = 1600, H = 470;
  const stroke = makeSCurve(300, 420, 300, 84, 30);
  const pts = stroke[0].points;
  const polyStr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const nodes = pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1);

  const art = generateArtwork({
    styleId: 'chrome-thorns',
    strokes: stroke,
    params: { density: 64, thornLength: 74, thickness: 56, curvature: 68, ornaments: 70, glow: 0 },
    seed: 404,
    overlapMode: 'solid',
    canvasSize: { width: 600, height: 600 },
  });
  const vb = getTightViewBox(art, 28, 220, 220);

  const sketchSvg = `<svg viewBox="${vb}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
    <polyline points="${polyStr}" fill="none" stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="10 8" opacity="0.9"/>
    <polyline points="${polyStr}" fill="none" stroke="rgba(56,189,248,0.18)" stroke-width="14" stroke-linecap="round"/>
    ${nodes.map((n) => `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${(3.6 + n.p * 3.8).toFixed(1)}" fill="#070a10" stroke="#38bdf8" stroke-width="2.2"/>`).join('')}
  </svg>`;

  const procSvg = renderSvg(art, { fg: '#f6f8fb', transparent: true, viewBox: vb, w: 600, h: 600 });
  const stencilSvg = renderSvg(art, { fg: '#090a0d', bg: '#ffffff', transparent: false, stencil: true, viewBox: vb, w: 600, h: 600 });

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(W, H)}
    .wrap {
      width: ${W}px; height: ${H}px; padding: 28px 34px;
      background: #08090d; border: 1px solid rgba(255,255,255,0.09);
      display: flex; flex-direction: column; gap: 18px;
    }
    .hdr { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(255,255,255,0.09); padding-bottom: 11px; }
    .hdr-title { font-size: 15px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
    .hdr-sub { font-size: 11.5px; color: #8c98ab; letter-spacing: 0.06em; }
    .flow { display: grid; grid-template-columns: 1fr 48px 1fr 48px 1fr; align-items: center; flex: 1; min-height: 0; }
    .card {
      height: 100%; background: #0d1016; border: 1px solid rgba(255,255,255,0.11); border-radius: 12px;
      display: flex; flex-direction: column; overflow: hidden;
    }
    .art { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; padding: 16px; background: #040507; }
    .art.paper { background: #ffffff; padding: 10px; }
    .art-grid {
      position: absolute; inset: 0;
      background-image: linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px);
      background-size: 32px 32px;
    }
    .art svg { position: relative; width: 100%; height: 100%; }
    .tag {
      position: absolute; left: 12px; top: 10px;
      font-size: 10px; font-weight: 700; letter-spacing: 0.12em;
      padding: 2px 8px; border-radius: 5px;
      background: rgba(15,19,28,0.88); color: #cbd5e1; border: 1px solid rgba(255,255,255,0.14);
    }
    .tag.blue { color: #7dd3fc; border-color: rgba(56,189,248,0.35); background: rgba(12, 24, 38, 0.9); }
    .tag.inv { color: #0b0d12; background: #f1f5f9; border-color: #cbd5e1; }
    .cap { padding: 10px 14px 12px; background: #12151d; border-top: 1px solid rgba(255,255,255,0.08); }
    .cap-t { font-size: 13.5px; font-weight: 700; color: #f6f8fb; }
    .cap-d { font-size: 11.2px; color: #95a3b8; margin-top: 2px; }
    .arrow { display: grid; place-items: center; color: #64748b; }
  </style></head><body>
    <div class="wrap">
      <div class="hdr">
        <span class="hdr-title">How It Works · Real-Time Vector Pipeline</span>
        <span class="hdr-sub mono">POINTER EVENTS → SMOOTHING → TANGENT BRANCHING → CLIPPERLIB</span>
      </div>
      <div class="flow">
        <div class="card">
          <div class="art"><div class="art-grid"></div><span class="tag blue mono">STEP 01</span>${sketchSvg}</div>
          <div class="cap">
            <div class="cap-t">Raw Sketch + Stylus Pressure</div>
            <div class="cap-d">Freehand brush, straight line, or 2-step curve resampled smoothly</div>
          </div>
        </div>
        <div class="arrow">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>
        </div>
        <div class="card">
          <div class="art"><div class="art-grid"></div><span class="tag mono">STEP 02</span>${procSvg}</div>
          <div class="cap">
            <div class="cap-t">Procedural Geometry &amp; Booleans</div>
            <div class="cap-d">Tangent needles, variable ribbon widths, interior cuts &amp; symmetry</div>
          </div>
        </div>
        <div class="arrow">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>
        </div>
        <div class="card">
          <div class="art paper"><span class="tag inv mono">STEP 03</span>${stencilSvg}</div>
          <div class="cap">
            <div class="cap-t">Clean Stencil &amp; Vector Export</div>
            <div class="cap-d">Glow stripped · #000 on #fff · SVG or 1×–4× transparent PNG</div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`;

  const htmlPath = path.join(OUT_PLATES, 'pipeline-sketch-to-sigil.html');
  fs.writeFileSync(htmlPath, html, 'utf8');
  manifest.push({ name: 'pipeline-sketch-to-sigil.png', htmlPath, width: W, height: H, scale: 1 });
}

// =========================================================================
// 4. SYMMETRY MODES SHOWCASE (1600 x 390)
// =========================================================================
{
  const W = 1600, H = 390;
  const symSpecs = [
    { key: 'none', label: 'None', styleId: 'eclipse', seed: 612, strokes: makeSymNoneStroke(), axes: [] },
    { key: 'vertical', label: 'Vertical Mirror', styleId: 'plume', seed: 709, strokes: makeWingStroke(200, 200, 1).map(s => ({ ...s, points: s.points.map(p => ({ x: 200 + (p.x - 200) * 0.44, y: 200 + (p.y - 200) * 0.56, p: p.p })) })), axes: [90] },
    { key: 'horizontal', label: 'Horizontal Mirror', styleId: 'gothic-filigree', seed: 205, strokes: makeSymBaseStroke(), axes: [0] },
    { key: 'quad', label: 'Quad (4-Way)', styleId: 'chrome-thorns', seed: 418, strokes: makeSymBaseStroke(), axes: [0, 90] },
    { key: 'radial-4', label: 'Radial ×4', styleId: 'silk-web', seed: 515, strokes: makeSymBaseStroke(), axes: [0, 45, 90, 135] },
    { key: 'radial-8', label: 'Radial ×8', styleId: 'plume', seed: 711, strokes: makeSymBaseStroke(), axes: [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5] },
  ];

  const cards = symSpecs.map((sp) => {
    const art = generateArtwork({
      styleId: sp.styleId,
      strokes: sp.strokes,
      params: { density: 50, thornLength: 58, thickness: 48, curvature: 70, ornaments: 58, glow: 0 },
      seed: sp.seed,
      symmetry: sp.key,
      overlapMode: 'solid',
      canvasSize: { width: 400, height: 400 },
    });
    const axesSvg = sp.axes.map((deg) => {
      const r = (deg * Math.PI) / 180;
      const x1 = 200 - Math.cos(r) * 260, y1 = 200 - Math.sin(r) * 260;
      const x2 = 200 + Math.cos(r) * 260, y2 = 200 + Math.sin(r) * 260;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(56,189,248,0.28)" stroke-width="1.2" stroke-dasharray="6 6"/>`;
    }).join('');
    const svg = renderSvg(art, {
      fg: '#f3f6fb', transparent: true, viewBox: sp.key === 'none' ? '-24 -24 448 448' : '0 0 400 400', w: 400, h: 400,
      extraContent: axesSvg,
    });
    return `<div class="scard"><div class="sart">${svg}</div><div class="scap"><span class="slbl">${sp.label}</span><span class="skey mono">${sp.styleId.split('-')[0]}</span></div></div>`;
  }).join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(W, H)}
    .wrap {
      width: ${W}px; height: ${H}px; padding: 26px 34px;
      background: #08090d; border: 1px solid rgba(255,255,255,0.09);
      display: flex; flex-direction: column; gap: 16px;
    }
    .hdr { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(255,255,255,0.09); padding-bottom: 10px; }
    .hdr-title { font-size: 15px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
    .hdr-sub { font-size: 11px; color: #8c98ab; letter-spacing: 0.06em; }
    .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 14px; flex: 1; min-height: 0; }
    .scard { background: #0d1016; border: 1px solid rgba(255,255,255,0.10); border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; }
    .sart { flex: 1; min-height: 0; background: #030406; display: grid; place-items: center; padding: 6px; }
    .sart svg { width: 100%; height: 100%; }
    .scap { padding: 9px 11px; background: #12151d; border-top: 1px solid rgba(255,255,255,0.08); display: flex; justify-content: space-between; align-items: center; gap: 6px; }
    .slbl { font-size: 11.8px; font-weight: 600; color: #edf1f7; white-space: nowrap; }
    .skey { font-size: 9.5px; color: #6e7c91; text-transform: uppercase; }
  </style></head><body>
    <div class="wrap">
      <div class="hdr">
        <span class="hdr-title">Symmetry Engine · Live Guides &amp; Multi-Axis Mirroring</span>
        <span class="hdr-sub mono">ALSO INCLUDES RADIAL ×6 · PER-LAYER SETTING</span>
      </div>
      <div class="grid">${cards}</div>
    </div>
  </body></html>`;

  const htmlPath = path.join(OUT_PLATES, 'symmetry-modes.html');
  fs.writeFileSync(htmlPath, html, 'utf8');
  manifest.push({ name: 'symmetry-modes.png', htmlPath, width: W, height: H, scale: 1 });
}

// =========================================================================
// 5. OVERLAP COMPARISON: SOLID (DEFAULT) vs CUTOUT (OPTIONAL) (1600 x 460)
// =========================================================================
{
  const W = 1600, H = 460;
  const strokes = makeCrossingPlumeStrokes();
  const params = { density: 62, thornLength: 68, thickness: 56, curvature: 74, ornaments: 68, glow: 0 };
  const artSolid = generateArtwork({ styleId: 'plume', strokes, params, seed: 707, overlapMode: 'solid', canvasSize: { width: 700, height: 600 } });
  const artCutout = generateArtwork({ styleId: 'plume', strokes, params, seed: 707, overlapMode: 'cutout', canvasSize: { width: 700, height: 600 } });
  const vb = getTightViewBox(artSolid, 26, 260, 260);
  const ringMarkup = `<circle cx="352" cy="360" r="102" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-dasharray="8 6" opacity="0.72"/>`;

  const svgSolid = renderSvg(artSolid, { fg: '#f6f8fb', transparent: true, viewBox: vb, w: 700, h: 600, extraContent: ringMarkup });
  const svgCut = renderSvg(artCutout, { fg: '#f6f8fb', transparent: true, viewBox: vb, w: 700, h: 600, extraContent: ringMarkup });

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(W, H)}
    .wrap {
      width: ${W}px; height: ${H}px; padding: 26px 34px;
      background: #08090d; border: 1px solid rgba(255,255,255,0.09);
      display: flex; flex-direction: column; gap: 16px;
    }
    .hdr { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid rgba(255,255,255,0.09); padding-bottom: 10px; }
    .hdr-title { font-size: 15px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
    .hdr-sub { font-size: 11px; color: #8c98ab; letter-spacing: 0.06em; }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; flex: 1; min-height: 0; }
    .panel { background: #0d1016; border: 1px solid rgba(255,255,255,0.11); border-radius: 12px; overflow: hidden; display: grid; grid-template-columns: 1.3fr 1fr; }
    .panel.is-default { border-color: rgba(255,255,255,0.24); }
    .art { background: #020305; display: grid; place-items: center; padding: 12px; position: relative; border-right: 1px solid rgba(255,255,255,0.08); }
    .art svg { width: 100%; height: 100%; }
    .info { padding: 26px 26px; display: flex; flex-direction: column; justify-content: center; gap: 10px; background: #10131a; }
    .badge {
      display: inline-block; align-self: flex-start;
      padding: 3px 9px; border-radius: 999px; font-size: 10px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;
    }
    .badge.def { background: #f6f8fb; color: #090b10; }
    .badge.opt { background: rgba(255,255,255,0.08); color: #cbd5e1; border: 1px solid rgba(255,255,255,0.16); }
    .mode-t { font-size: 26px; font-weight: 800; color: #f8fafc; letter-spacing: 0.02em; }
    .mode-d { font-size: 13px; color: #9faec2; line-height: 1.5; }
    .mode-tech { margin-top: 8px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 10.5px; color: #7e8da3; line-height: 1.45; }
  </style></head><body>
    <div class="wrap">
      <div class="hdr">
        <span class="hdr-title">Stroke Overlap Mode · Per-Layer Toggle</span>
        <span class="hdr-sub mono">SRC/CORE/STYLES/OVERLAP.JS · SAVED IN .SIGIL v5</span>
      </div>
      <div class="cols">
        <div class="panel is-default">
          <div class="art">${svgSolid}</div>
          <div class="info">
            <span class="badge def mono">Default</span>
            <div class="mode-t">Solid</div>
            <div class="mode-d">Crossing strokes and mirrored copies stay unified in the same color — zero black checkerboard artifacts, while preserving every genuine interior cutout.</div>
            <div class="mode-tech mono">Separate &lt;path&gt; subpaths per stroke &amp; symmetry copy.</div>
          </div>
        </div>
        <div class="panel">
          <div class="art">${svgCut}</div>
          <div class="info">
            <span class="badge opt mono">Optional</span>
            <div class="mode-t">Cutout</div>
            <div class="mode-d">Merges overlapping shapes into one compound path so intersections invert into negative-space windows for stylized lace or glitch compositions.</div>
            <div class="mode-tech mono">Single compound fill-rule="evenodd" SVG path.</div>
          </div>
        </div>
      </div>
    </div>
  </body></html>`;

  const htmlPath = path.join(OUT_PLATES, 'overlap-comparison.html');
  fs.writeFileSync(htmlPath, html, 'utf8');
  manifest.push({ name: 'overlap-comparison.png', htmlPath, width: W, height: H, scale: 1 });
}

// =========================================================================
// 6. DIAGONAL SPLIT BANNER: CLEAN STENCIL <-> DARK MODE (1600 x 500)
// =========================================================================
{
  const W = 1600, H = 500;
  // Build crisp symmetrical Razor Plume wings in SOLID mode (zero center checkerboard!)
  const wingArt = generateArtwork({
    styleId: 'plume',
    strokes: makeWingStroke(800, 255, 1),
    params: { density: 56, thornLength: 64, thickness: 56, curvature: 74, ornaments: 66, glow: 0 },
    seed: 709,
    symmetry: 'vertical',
    overlapMode: 'solid',
    canvasSize: { width: W, height: H },
  });
  const vb = getTightViewBox(wingArt, 38, 1100, 380);
  const darkWing = renderSvg(wingArt, { fg: '#f6f8fb', transparent: true, viewBox: vb, w: W, h: H });
  const lightWing = renderSvg(wingArt, { fg: '#090a0d', transparent: true, viewBox: vb, w: W, h: H });

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(W, H)}
    .stage { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; border: 1px solid rgba(255,255,255,0.12); }
    .half { position: absolute; inset: 0; display: grid; place-items: center; padding: 38px 110px 44px; }
    .half.light {
      background: #f4f6fa;
      clip-path: polygon(0 0, 56% 0, 44% 100%, 0 100%);
    }
    .half.dark {
      background: radial-gradient(ellipse 75% 85% at 68% 50%, #11151f 0%, #050609 75%);
      clip-path: polygon(56% 0, 100% 0, 100% 100%, 44% 100%);
    }
    .half svg { width: 100%; height: 100%; }
    .slash {
      position: absolute; inset: 0; pointer-events: none;
    }
    .top-pill {
      position: absolute; top: 24px; left: 50%; transform: translateX(-50%);
      padding: 6px 18px; border-radius: 999px;
      background: #0d1016; color: #f6f8fb; border: 1px solid rgba(255,255,255,0.22);
      font-size: 11.5px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase;
      box-shadow: 0 10px 28px rgba(0,0,0,0.35);
    }
    .bot-pill {
      position: absolute; bottom: 24px; left: 50%; transform: translateX(-50%);
      padding: 6px 18px; border-radius: 999px;
      background: #0d1016; color: #e2e8f0; border: 1px solid rgba(255,255,255,0.20);
      font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase;
      box-shadow: 0 10px 28px rgba(0,0,0,0.35);
    }
    .corner-l { position: absolute; left: 32px; bottom: 26px; font-size: 10.5px; letter-spacing: 0.14em; color: rgba(15,23,42,0.55); font-weight: 600; }
    .corner-r { position: absolute; right: 32px; bottom: 26px; font-size: 10.5px; letter-spacing: 0.14em; color: rgba(203,213,225,0.55); font-weight: 600; }
  </style></head><body>
    <div class="stage">
      <div class="half light">${lightWing}</div>
      <div class="half dark">${darkWing}</div>
      <svg class="slash" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        <line x1="${W * 0.56}" y1="0" x2="${W * 0.44}" y2="${H}" stroke="#38bdf8" stroke-width="2.5" opacity="0.85"/>
      </svg>
      <div class="top-pill mono">Clean Stencil &nbsp;↔&nbsp; Dark Mode</div>
      <div class="bot-pill mono">SVG · 1×–4× PNG · Transparent · Solid Overlap</div>
      <div class="corner-l mono">PRINT / TATTOO STENCIL</div>
      <div class="corner-r mono">STUDIO CANVAS</div>
    </div>
  </body></html>`;

  const htmlPath = path.join(OUT_PLATES, 'stencil-split.html');
  fs.writeFileSync(htmlPath, html, 'utf8');
  manifest.push({ name: 'stencil-split.png', htmlPath, width: W, height: H, scale: 1 });
}

fs.writeFileSync(path.join(OUT_PLATES, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
console.log(`Generated ${manifest.length} README design plates in ${OUT_PLATES}`);
