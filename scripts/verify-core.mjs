// Verification suite for THXRN v1.13:
// - 5 active styles (Filigrana gótica, Espinas cromadas, Red de seda, Eclipse, Pluma afilada)
// - Seed variation, vertical symmetry doubling, clean transparent & stencil B/N SVG exports
// - Multi-layer SVG export with transform + per-layer color
// - v5 roundtrip (vector + trace) + legacy v1/v4 compatibility (skips removed script layers & unknown styleIds)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setClipperLib } from '../src/core/clipper-adapter.js';
import { STYLES, generateArtwork, getStyle } from '../src/core/styles/index.js';
import { buildSvgMarkup } from '../src/core/exporter.js';
import { defaultTransform, parseProject, serializeProject, PROJECT_VERSION } from '../src/core/project.js';

const require = createRequire(import.meta.url);
setClipperLib(require('clipper-lib'));

assert.equal(PROJECT_VERSION, 5);
assert.equal(STYLES.length, 5);
assert.deepEqual(STYLES.map((s) => s.id), ['gothic-filigree', 'chrome-thorns', 'silk-web', 'eclipse', 'plume']);
assert.equal(getStyle('astral').id, 'chrome-thorns');
assert.equal(getStyle('codice').id, 'chrome-thorns');
assert.equal(getStyle('organic-neotribal').id, 'chrome-thorns');

const stroke = [
  { id: 't1', kind: 'free', points: [{ x: 240, y: 110, p: 0.5 }, { x: 320, y: 260, p: 0.8 }, { x: 210, y: 420, p: 0.65 }, { x: 290, y: 560, p: 0.52 }] },
];
const params = { density: 62, thornLength: 68, thickness: 48, curvature: 70, ornaments: 70, glow: 28 };

for (const st of STYLES) {
  const a1 = generateArtwork({ styleId: st.id, strokes: stroke, seed: 100 + st.index, params, symmetry: 'none', canvasSize: { width: 1200, height: 900 } });
  const a2 = generateArtwork({ styleId: st.id, strokes: stroke, seed: 88888 + st.index, params, symmetry: 'none', canvasSize: { width: 1200, height: 900 } });
  const aSym = generateArtwork({ styleId: st.id, strokes: stroke, seed: 100 + st.index, params, symmetry: 'vertical', canvasSize: { width: 1200, height: 900 } });

  assert.ok(a1.stats.ringCount > 10, `${st.id} must generate > 10 rings (got ${a1.stats.ringCount})`);
  assert.notEqual(
    a1.layers.find((l) => l.role === 'primary').d,
    a2.layers.find((l) => l.role === 'primary').d,
    `${st.id} must vary with seed`,
  );
  assert.ok(aSym.stats.ringCount >= a1.stats.ringCount * 1.4, `${st.id} vertical symmetry should expand rings (${aSym.stats.ringCount} vs ${a1.stats.ringCount})`);

  const svgTransparent = buildSvgMarkup({
    artwork: a1,
    width: 1200,
    height: 900,
    bgColor: '#000000',
    fgColor: '#f6f8fb',
    transparent: true,
    stencilClean: false,
  });
  assert.ok(svgTransparent.includes('fill-rule="evenodd"'), `${st.id} transparent SVG must use evenodd`);
  assert.ok(!svgTransparent.includes('<rect'), `${st.id} transparent SVG must omit background rect`);

  const svgStencil = buildSvgMarkup({
    artwork: a1,
    width: 1200,
    height: 900,
    bgColor: '#ffffff',
    fgColor: '#000000',
    transparent: false,
    stencilClean: true,
    includeGlow: true,
  });
  assert.ok(!svgStencil.includes('<filter'), `${st.id} stencil SVG must strip glow filters`);
  assert.ok(svgStencil.includes('fill="#ffffff"'), `${st.id} stencil SVG must use white background`);
  assert.ok(svgStencil.includes('fill="#000000"'), `${st.id} stencil SVG must use black ink`);

  console.log(`PASS ${st.index}. ${st.id}: ${a1.stats.ringCount} rings (sym: ${aSym.stats.ringCount})`);
}

// Multi-layer SVG export with transform + per-layer color + stencil override
const red = generateArtwork({ styleId: 'silk-web', strokes: stroke, seed: 202, params });
const ecl = generateArtwork({ styleId: 'eclipse', strokes: stroke, seed: 303, params });
const tr = { ...defaultTransform(), tx: 40, ty: -20, scaleX: 1.15, scaleY: 0.9, rotation: 18, flipX: true };
const multiSvg = buildSvgMarkup({
  items: [
    { name: 'Red lateral', artwork: red, opacity: 80, blendMode: 'screen', color: '#38bdf8', transform: tr, pivot: { x: 260, y: 340 } },
    { name: 'Eclipse central', artwork: ecl, opacity: 100, blendMode: 'source-over', color: '#e2e8f0', transform: defaultTransform(), pivot: null },
  ],
  bgColor: '#000000',
  fgColor: '#f6f8fb',
});
assert.ok(multiSvg.includes('transform="translate('), 'Multi-layer SVG must include transform attribute');
assert.ok(multiSvg.includes('fill="#38bdf8"'), 'Multi-layer SVG must honor per-layer color');
assert.ok(multiSvg.includes('mix-blend-mode:screen'), 'Multi-layer SVG must honor blend mode');

const multiStencil = buildSvgMarkup({
  items: [
    { name: 'Red lateral', artwork: red, opacity: 80, blendMode: 'screen', color: '#38bdf8', transform: tr, pivot: { x: 260, y: 340 } },
  ],
  bgColor: '#ffffff',
  fgColor: '#000000',
  stencilClean: true,
});
assert.ok(!multiStencil.includes('mix-blend-mode'), 'Stencil SVG must force normal blend mode');
assert.ok(!multiStencil.includes('#38bdf8'), 'Stencil SVG must override custom layer colors to black');
console.log('PASS multi-layer SVG transform + color + stencil override');

// v5 roundtrip (vector + trace)
const v5Json = serializeProject({
  canvasSize: { width: 1200, height: 900 },
  showSketch: true,
  colorMode: 'custom',
  customBg: '#101218',
  customFg: '#e2e8f0',
  activeLayerId: 'l2',
  layers: [
    { id: 'tr1', name: 'Calco', type: 'trace', visible: true, locked: false, opacity: 45, blendMode: 'source-over', transform: defaultTransform(), pivot: { x: 600, y: 450 }, dataUrl: 'data:image/png;base64,iVBORw0KGgo=', naturalW: 300, naturalH: 300 },
    { id: 'l1', name: 'Red', type: 'vector', visible: true, locked: false, opacity: 90, blendMode: 'source-over', transform: tr, pivot: { x: 260, y: 340 }, color: '#38bdf8', styleId: 'silk-web', seed: 202, symmetry: 'none', params, strokes: stroke },
    { id: 'l2', name: 'Eclipse', type: 'vector', visible: true, locked: false, opacity: 100, blendMode: 'source-over', transform: defaultTransform(), pivot: null, color: null, styleId: 'eclipse', seed: 303, symmetry: 'vertical', params, strokes: stroke },
  ],
});
const loadedV5 = parseProject(v5Json);
assert.equal(loadedV5.layers.length, 3);
assert.equal(loadedV5.layers[0].type, 'trace');
assert.equal(loadedV5.layers[1].styleId, 'silk-web');
assert.equal(loadedV5.layers[1].color, '#38bdf8');
assert.equal(loadedV5.layers[2].styleId, 'eclipse');
assert.equal(loadedV5.activeLayerId, 'l2');
console.log('PASS v5 vector + trace roundtrip');

// Legacy v4 migration: skips removed script layer, falls back unknown styleId safely
const legacyV4 = JSON.stringify({
  format: 'draw-to-sigilism',
  version: 4,
  canvasSize: { width: 1200, height: 900 },
  activeLayerId: 'scr1',
  layers: [
    { id: 'scr1', name: 'Cursiva', type: 'script', visible: true, script: { variant: 'cursive' } },
    { id: 'l1', name: 'Viejo Códice', type: 'vector', visible: true, styleId: 'codice', seed: 309, params, strokes: stroke },
  ],
});
const loadedV4 = parseProject(legacyV4);
assert.equal(loadedV4.layers.length, 1, 'Legacy script layer must be skipped on parse');
assert.equal(loadedV4.layers[0].id, 'l1');
assert.equal(getStyle(loadedV4.layers[0].styleId).id, 'chrome-thorns');
assert.equal(loadedV4.activeLayerId, 'l1');

// Legacy v1 migration
const legacyV1 = JSON.stringify({
  version: 1,
  styleId: 'astral',
  seed: 42,
  params,
  strokes: stroke,
  traceImage: { name: 'ref.png', dataUrl: 'data:image/png;base64,AAAA', opacity: 35, scale: 120, rotation: 15, x: 640, y: 420 },
});
const loadedV1 = parseProject(legacyV1);
assert.equal(loadedV1.layers.length, 2);
assert.equal(loadedV1.layers[0].type, 'trace');
assert.equal(loadedV1.layers[1].type, 'vector');
console.log('PASS legacy v1 & v4 migration');

// Overlap mode test: 2 crossing strokes stay separate same-color subpaths in 'solid' (default)
// and invert into 1 compound evenodd path in 'cutout'.
const twoStrokes = [
  { id: 'o1', kind: 'free', points: [{ x: 300, y: 180, p: 0.55 }, { x: 640, y: 680, p: 0.55 }] },
  { id: 'o2', kind: 'free', points: [{ x: 420, y: 180, p: 0.55 }, { x: 760, y: 680, p: 0.55 }] },
];
const ovSolid = generateArtwork({ styleId: 'plume', strokes: twoStrokes, seed: 707, params, symmetry: 'none', overlapMode: 'solid' });
const ovCutout = generateArtwork({ styleId: 'plume', strokes: twoStrokes, seed: 707, params, symmetry: 'none', overlapMode: 'cutout' });
const ovSymSolid = generateArtwork({ styleId: 'plume', strokes: [twoStrokes[0]], seed: 707, params, symmetry: 'vertical', overlapMode: 'solid' });
assert.equal(ovSolid.layers.find((l) => l.role === 'primary').subpaths.length, 2, 'Solid overlap must keep 2 separate stroke subpaths');
assert.equal(ovCutout.layers.find((l) => l.role === 'primary').subpaths.length, 1, 'Cutout overlap must merge into 1 compound evenodd path');
assert.equal(ovSymSolid.layers.find((l) => l.role === 'primary').subpaths.length, 2, 'Solid vertical symmetry must separate mirrored subpaths');
const ovSvg = buildSvgMarkup({ artwork: ovSolid, transparent: true });
assert.equal((ovSvg.match(/<path /g) || []).length, 4, 'Solid overlap SVG should emit 2 paths per layer (glow + primary)');
const ovProj = parseProject(serializeProject({
  canvasSize: { width: 1200, height: 900 },
  activeLayerId: 'l1',
  layers: [{ id: 'l1', name: 'Cut', type: 'vector', visible: true, styleId: 'plume', seed: 707, overlapMode: 'cutout', params, strokes: twoStrokes }],
}));
assert.equal(ovProj.layers[0].overlapMode, 'cutout', 'overlapMode cutout must roundtrip in .sigil');
assert.equal(loadedV4.layers[0].overlapMode, 'solid', 'Legacy v4 layers must default overlapMode to solid');
console.log('PASS solid vs cutout overlap mode & .sigil roundtrip');

console.log('ALL V1.14 CHECKS PASSED!');
