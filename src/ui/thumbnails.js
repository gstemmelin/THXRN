// Live miniature SVG preview thumbnails for all 5 styles.
import { generateArtwork } from '../core/styles/index.js';

function makeThumbStroke() {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push({
      x: 150 + Math.sin(t * Math.PI * 2 - 0.35) * 52,
      y: 28 + t * 144,
      p: 0.55 + 0.25 * Math.sin(t * Math.PI),
    });
  }
  return [{ id: 'thumb', points: pts }];
}

function makePlumeThumbStroke() {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push({
      x: 42 + t * 212 - Math.sin(t * Math.PI) * 24,
      y: 174 - t * 144 - Math.sin(t * Math.PI) * 28,
      p: 0.52 + 0.3 * Math.sin(t * Math.PI),
    });
  }
  return [{ id: 'thumb-plume', points: pts }];
}

const THUMB_PRESETS = {
  'gothic-filigree': {
    params: { density: 54, thornLength: 46, thickness: 56, curvature: 72, ornaments: 66, glow: 0 },
    seed: 202,
    viewBox: '16 -38 268 286',
  },
  'chrome-thorns': {
    params: { density: 54, thornLength: 52, thickness: 56, curvature: 68, ornaments: 56, glow: 0 },
    seed: 104,
    viewBox: '32 -42 236 292',
  },
  'silk-web': {
    params: { density: 62, thornLength: 50, thickness: 50, curvature: 74, ornaments: 64, glow: 0 },
    seed: 404,
    viewBox: '10 -46 280 296',
  },
  eclipse: {
    params: { density: 62, thornLength: 52, thickness: 54, curvature: 74, ornaments: 72, glow: 0 },
    seed: 505,
    viewBox: '-12 -64 324 340',
  },
  plume: {
    params: { density: 58, thornLength: 66, thickness: 62, curvature: 74, ornaments: 68, glow: 0 },
    seed: 707,
    viewBox: '14 -38 308 232',
    strokesFn: makePlumeThumbStroke,
  },
};

export function buildStyleThumbnailSvg(styleId) {
  const preset = THUMB_PRESETS[styleId] || THUMB_PRESETS['chrome-thorns'];
  const art = generateArtwork({
    styleId,
    strokes: preset.strokesFn ? preset.strokesFn() : makeThumbStroke(),
    params: preset.params,
    seed: preset.seed,
    symmetry: 'none',
    canvasSize: { width: 300, height: 200 },
  });
  const paths = art.layers
    .filter((l) => l.role !== 'glow' && (l.subpaths?.length || l.d))
    .flatMap((l) => (l.subpaths?.length ? l.subpaths : [{ d: l.d, fillRule: l.fillRule || 'evenodd' }]))
    .map((sp) => `<path d="${sp.d}" fill="#f5f7fb" fill-rule="${sp.fillRule || 'evenodd'}"/>`)
    .join('');
  return `<svg viewBox="${preset.viewBox}" preserveAspectRatio="xMidYMid meet">${paths}</svg>`;
}
