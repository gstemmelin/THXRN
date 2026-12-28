// ★ STYLE 3: Red (Silk Web / Liquid Cell Network)
// Visual DNA derived strictly from user Reference Image 2 (media_1798425590753_2a7e0141.jpg):
//   - Silky, smooth, continuous liquid-wire / spider-silk cell network (zero jagged noise, zero chunky spine bar).
//   - Varied oval/circular organic bubbles (big airy cells + tiny interstitial pores) packed along the spine
//     and fused via real morphological closing (+R / -R round offset) into concave hyperbolic meniscus webs.
//   - Non-overlapping individual cell voids punched cleanly inside the closed liquid envelope so adjacent
//     bubbles NEVER collapse into messy rectangles or ladder bars.
//   - Delicate ultra-graceful sweeping circular arcs / C-rings (180°–275°) erupting tangentially from meniscus
//     hubs and tapering seamlessly to whisper-thin hair tips.
//   - Long sleek gracefully curving terminal needles stretching far out of both ends.

import {
  buildFrames,
  clamp,
  frameAtS,
  frameAtT,
  lerp,
  smoothStroke,
  vec,
} from '../math.js';
import {
  buildOrganicBlob,
  buildVariableRibbon,
  clampParam,
  transformLayerPaths,
} from '../geometry.js';
import {
  differenceRings,
  filterByMinArea,
  offsetRings,
  ringsToSmoothSvgPath,
  unionRings,
} from '../clipper-adapter.js';
import { createRng, hashSeed } from '../rng.js';

export const STYLE_SILK_WEB_META = {
  id: 'silk-web',
  index: 3,
  name: 'Red orgánica',
  shortName: 'Red',
  description: 'Malla sedosa de células huecas, uniones líquidas y grandes arcos circulares finísimos.',
  implemented: true,
};

function resolveParams(raw = {}) {
  const density = clampParam(raw.density, 62) / 100;
  const thornLen = clampParam(raw.thornLength, 68) / 100;
  const thickness = clampParam(raw.thickness, 48) / 100;
  const curvature = clampParam(raw.curvature, 74) / 100;
  const ornaments = clampParam(raw.ornaments, 68) / 100;
  const glow = clampParam(raw.glow, 14) / 100;

  return {
    density,
    thornLen,
    thickness,
    curvature,
    ornaments,
    glow,
    cellScale: lerp(0.76, 1.28, thickness),
    wallW: lerp(1.5, 3.0, thickness),
    arcScale: lerp(0.68, 1.46, thornLen),
    sweepScale: lerp(0.7, 1.22, curvature),
  };
}

// Build a silky circular/spiral sweeping C-arc starting EXACTLY tangent to origin
// with a delicate meniscus root that blends seamlessly into cell hubs and tapers to a hair tip.
function buildSilkArc({
  origin,
  tangent,
  side = 1,
  direction = 1,
  radius = 70,
  angleSpan = 4.2,
  rootWidth = 5.2,
  rootFlare = 1.55,
  spiralTight = 0.12,
  steps = 40,
}) {
  const T = vec.norm(vec.mul(tangent, direction));
  const N = { x: -T.y * side, y: T.x * side };
  const center = vec.add(origin, vec.mul(N, radius));
  const startAng = Math.atan2(origin.y - center.y, origin.x - center.x);

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startAng + t * angleSpan * side;
    const r = radius * (1 - spiralTight * Math.pow(t, 1.35));
    pts.push({ x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r });
  }

  return buildVariableRibbon(
    pts,
    (t) => {
      const flare = 1 + (rootFlare - 1) * Math.pow(Math.max(0, 1 - t / 0.18), 2.4);
      const body = Math.pow(Math.max(0, 1 - t), 1.65);
      return Math.max(0.24, rootWidth * body * flare);
    },
    { sharpEnds: true },
  );
}

// Build a long sleek gently-curving silky terminal needle.
function buildSilkTerminalNeedle(origin, tangent, length, baseW, side, curveAmt) {
  const T = vec.norm(tangent);
  const N = { x: -T.y * side, y: T.x * side };
  const steps = 30;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bend = Math.sin(t * Math.PI * 0.68) * curveAmt * length * 0.15;
    pts.push({
      x: origin.x + T.x * t * length + N.x * bend,
      y: origin.y + T.y * t * length + N.y * bend,
    });
  }
  return buildVariableRibbon(
    pts,
    (t) => {
      const flare = 1 + 0.22 * Math.pow(Math.max(0, 1 - t / 0.14), 2.0);
      return Math.max(0.22, baseW * Math.pow(Math.max(0, 1 - t), 1.82) * flare);
    },
    { sharpEnds: true },
  );
}

function generateStrokeSilkWeb(rawStroke, cfg, globalSeed, strokeIndex) {
  if (!rawStroke?.points || rawStroke.points.length < 2) return [];
  const strokeSeed = hashSeed(globalSeed, strokeIndex * 251 + 73, rawStroke.points[0].x, rawStroke.points[0].y);
  const rng = createRng(strokeSeed);

  const smoothed = smoothStroke(rawStroke.points, { step: 5.5, laplacianPasses: 4, chaikinIters: 2, strength: 0.52 });
  if (smoothed.length < 2) return [];
  const frames = buildFrames(smoothed);
  const totalLen = frames[frames.length - 1].s;
  if (totalLen < 12) return [];

  const hubSolids = [];
  const wireSolids = [];
  const cellHoles = [];

  // 1) Slender fluid spine thread connecting clusters — thin enough to never turn into a chunky slab.
  const spineRibbon = buildVariableRibbon(
    frames,
    (t, f) => {
      const env = Math.pow(Math.sin(t * Math.PI), 0.55);
      const press = lerp(0.84, 1.18, clamp(f.p ?? 0.55, 0.1, 1.0));
      return Math.max(1.8, lerp(3.8, 6.2, cfg.thickness) * (0.35 + 0.65 * env) * press);
    },
    { sharpEnds: true },
  );
  if (spineRibbon) hubSolids.push(spineRibbon);

  // 2) Pack non-overlapping organic oval/circular bubbles along the spine:
  //    mix medium/large hero cells with tiny interstitial pores right beside them (liquid foam look).
  const wallGap = cfg.wallW * 1.15;
  const placed = [];

  function tryPlaceCell(center, angTan, rx, ry, seedOffset) {
    // Reject if overlapping an existing void closer than wallGap (using elliptical mean radius)
    const rEff = (rx + ry) * 0.5;
    for (let i = 0; i < placed.length; i++) {
      const c = placed[i];
      if (vec.dist(c.p, center) < c.r + rEff + wallGap * 1.1) return false;
    }
    placed.push({ p: center, r: rEff, rx, ry });
    const rim = wallGap;
    hubSolids.push(buildOrganicBlob(center, angTan, rx + rim, ry + rim, strokeSeed + seedOffset, { wobble: 0.04, steps: 26 }));
    cellHoles.push(buildOrganicBlob(center, angTan, rx, ry, strokeSeed + seedOffset, { wobble: 0.04, steps: 26 }));
    return true;
  }

  // Primary alternating hero cells hugging the spine
  const primaryStep = lerp(34, 21, cfg.density);
  let side = rng.sign();
  let stepIdx = 0;
  for (let s = 24; s < totalLen - 24; s += primaryStep * rng.range(0.75, 1.16)) {
    const f = frameAtS(frames, s);
    if (!f) continue;
    const t = s / totalLen;
    const midBoost = 0.72 + 0.42 * Math.sin(t * Math.PI);
    const rx = rng.range(10.5, 22.5) * cfg.cellScale * midBoost;
    const ry = rx * rng.range(0.62, 0.90);
    const lat = rng.range(0.22, 0.92) * ry * side;
    const center = { x: f.x + f.nx * lat, y: f.y + f.ny * lat };
    const angTan = vec.rot({ x: f.tx, y: f.ty }, rng.range(-0.36, 0.36));

    const ok = tryPlaceCell(center, angTan, rx, ry, stepIdx * 37 + 11);
    if (ok && rng.chance(0.55 + cfg.density * 0.25)) {
      // Opposite satellite bubble for true triple-junction liquid foam saddles!
      const rx2 = rng.range(7.0, 14.5) * cfg.cellScale;
      const ry2 = rx2 * rng.range(0.65, 0.95);
      const lat2 = -(ry2 + rng.range(2, 8)) * side;
      const c2 = { x: f.x + f.nx * lat2, y: f.y + f.ny * lat2 };
      tryPlaceCell(c2, vec.rot({ x: f.tx, y: f.ty }, rng.range(-0.4, 0.4)), rx2, ry2, stepIdx * 37 + 91);
    }
    side = -side;
    stepIdx++;
  }

  // Secondary tiny interstitial pores nested along the flanks
  const poreCount = Math.round(lerp(4, 14, cfg.density));
  for (let i = 0; i < poreCount; i++) {
    const t = lerp(0.14, 0.86, rng.range(0, 1));
    const f = frameAtT(frames, t);
    if (!f) continue;
    const pSide = rng.sign();
    const rx = rng.range(4.2, 8.8) * cfg.cellScale;
    const ry = rx * rng.range(0.68, 0.96);
    const lat = rng.range(6, 26) * cfg.cellScale * pSide;
    tryPlaceCell(
      { x: f.x + f.nx * lat, y: f.y + f.ny * lat },
      vec.rot({ x: f.tx, y: f.ty }, rng.range(-0.5, 0.5)),
      rx,
      ry,
      900 + i * 23,
    );
  }

  // 3) Morphological closing on hubSolids creates authentic concave hyperbolic meniscus bridges
  //    between neighboring cells — the signature liquid-silk aesthetic from Reference Image 2!
  const rawHubs = unionRings(hubSolids, { cleanDist: 0.16 });
  const closeR = Math.max(4.5, lerp(5.5, 9.5, cfg.curvature));
  let closedHubs = rawHubs;
  if (rawHubs.length) {
    const dilated = offsetRings(rawHubs, closeR, { joinType: 'round', cleanDist: 0.22 });
    const eroded = offsetRings(dilated, -closeR, { joinType: 'round', cleanDist: 0.18 });
    if (eroded.length) closedHubs = eroded;
  }

  // 4) Dramatic airy whisper-thin giant C-arcs erupting tangentially from hub perimeter
  const heroArcCount = Math.max(2, Math.min(4, Math.round(lerp(2, 3.6, cfg.ornaments))));
  let arcSide = rng.sign();
  for (let i = 0; i < heroArcCount; i++) {
    const t = lerp(0.18, 0.78, (i + rng.range(0.2, 0.8)) / heroArcCount);
    const f = frameAtT(frames, t);
    if (!f) continue;

    const r = rng.range(62, 118) * cfg.arcScale;
    const span = rng.range(3.3, 4.6) * lerp(0.88, 1.06, cfg.sweepScale);
    const arc = buildSilkArc({
      origin: { x: f.x + f.nx * arcSide * 4, y: f.y + f.ny * arcSide * 4 },
      tangent: { x: f.tx, y: f.ty },
      side: arcSide,
      direction: rng.chance(0.55) ? 1 : -1,
      radius: r,
      angleSpan: span,
      rootWidth: rng.range(3.8, 5.8) * lerp(0.8, 1.18, cfg.thickness),
      rootFlare: 1.55,
      spiralTight: rng.range(0.05, 0.13),
      steps: 44,
    });
    if (arc) wireSolids.push(arc);
    arcSide = -arcSide;
  }

  // Smaller graceful orbital hooks wrapping around cells
  const midArcCount = Math.max(2, Math.round(lerp(2, 6, cfg.density)));
  for (let i = 0; i < midArcCount; i++) {
    const t = lerp(0.1, 0.9, (i + rng.range(0.15, 0.85)) / midArcCount);
    const f = frameAtT(frames, t);
    if (!f) continue;
    const aSide = rng.sign();
    const arc = buildSilkArc({
      origin: { x: f.x, y: f.y },
      tangent: { x: f.tx, y: f.ty },
      side: aSide,
      direction: rng.chance(0.5) ? 1 : -1,
      radius: rng.range(24, 48) * cfg.arcScale,
      angleSpan: rng.range(2.4, 3.85) * lerp(0.86, 1.08, cfg.sweepScale),
      rootWidth: rng.range(2.8, 4.4) * lerp(0.8, 1.16, cfg.thickness),
      rootFlare: 1.48,
      spiralTight: rng.range(0.08, 0.18),
      steps: 30,
    });
    if (arc) wireSolids.push(arc);
  }

  // 5) Extremely long sleek curving terminal needles stretching seamlessly from both ends
  const fStart = frames[0];
  wireSolids.push(
    buildSilkTerminalNeedle(
      { x: fStart.x + fStart.tx * 2, y: fStart.y + fStart.ty * 2 },
      { x: -fStart.tx, y: -fStart.ty },
      rng.range(112, 202) * cfg.arcScale,
      rng.range(4.2, 6.2) * lerp(0.82, 1.18, cfg.thickness),
      rng.sign(),
      rng.range(0.55, 1.32) * cfg.sweepScale,
    ),
  );
  const fEnd = frames[frames.length - 1];
  wireSolids.push(
    buildSilkTerminalNeedle(
      { x: fEnd.x - fEnd.tx * 2, y: fEnd.y - fEnd.ty * 2 },
      { x: fEnd.tx, y: fEnd.ty },
      rng.range(126, 228) * cfg.arcScale,
      rng.range(4.6, 6.6) * lerp(0.82, 1.18, cfg.thickness),
      rng.sign(),
      rng.range(0.5, 1.24) * cfg.sweepScale,
    ),
  );

  // 6) Merge the smooth meniscus hubs with the delicate sweeping arcs, THEN punch
  //    the non-overlapping bubble voids cleanly out! (No boxy pipe double-walls!)
  const combinedOuter = unionRings([...closedHubs, ...wireSolids], { cleanDist: 0.16 });
  if (!combinedOuter.length) return [];

  let webbed = combinedOuter;
  if (cellHoles.length) {
    // Punch individual clean cells preserving a silky minimum rim against the outer contour
    const safeZone = offsetRings(combinedOuter, -Math.max(1.0, cfg.wallW * 0.58), { joinType: 'round', cleanDist: 0.14 });
    if (safeZone.length) {
      const borderBand = differenceRings(combinedOuter, safeZone, { cleanDist: 0.14 });
      const safeHoles = filterByMinArea(differenceRings(cellHoles, borderBand, { cleanDist: 0.12 }), 8.0);
      if (safeHoles.length) webbed = differenceRings(combinedOuter, safeHoles, { cleanDist: 0.14 });
    }
  }

  // Only add tiny liquid-chrome glint droplets inside the very widest triple-junction hubs
  // so thin bridges stay razor solid and sleek!
  const glint = offsetRings(webbed, -Math.max(2.9, cfg.wallW * 1.65), { joinType: 'round', cleanDist: 0.14 });
  const glintHoles = filterByMinArea(glint, 22.0);
  if (glintHoles.length) {
    webbed = differenceRings(webbed, glintHoles, { cleanDist: 0.14 });
  }

  return filterByMinArea(webbed, 1.0);
}

import { buildOverlapLayer } from './overlap.js';

export function generateSilkWeb({
  strokes = [],
  params = {},
  seed = 404,
  symmetry = 'none',
  overlapMode = 'solid',
  canvasSize = { width: 1200, height: 900 },
}) {
  const cfg = resolveParams(params);
  const center = { x: canvasSize.width * 0.5, y: canvasSize.height * 0.5 };
  const strokeGroups = [];

  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (!s?.points || s.points.length < 2) continue;
    const rings = generateStrokeSilkWeb(s, cfg, seed, i);
    if (rings.length) strokeGroups.push(rings);
  }

  const smoothOpts = { decimals: 1, sharpCos: 0.58 };
  const layers = [];
  if (cfg.glow > 0.04) {
    const gl = buildOverlapLayer({ id: 'silk-glow', role: 'glow', strokeRingGroups: strokeGroups, symmetry, center, overlapMode, smoothOpts, glowStrength: cfg.glow });
    if (gl) layers.push(gl);
  }
  const body = buildOverlapLayer({ id: 'silk-body', role: 'primary', strokeRingGroups: strokeGroups, symmetry, center, overlapMode, smoothOpts });
  if (body) layers.push(body);

  return {
    styleId: STYLE_SILK_WEB_META.id,
    layers,
    glowStrength: cfg.glow,
    stats: { strokeCount: strokes.length, ringCount: body ? body.rings.length : 0 },
  };
}
