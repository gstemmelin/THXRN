// ★ STYLE 4: Eclipse (Thorny Crescent Lace & Broken Lunar Rings)
// Unified style synthesized strictly from user Reference Images 1, 3, and 4:
//   (media_1798425585508_50054092.jpg, media_1798425595915_5637435e.jpg, media_1798425600435_0c98a242.jpg)
//   - Delicate craggy hollow organic spine bristling with serrated bubble-crescents.
//   - Cascading airy cluster of open circular C-rings / broken moon-arcs (195°–290°)
//     wrapping around open negative spaces and tapering to razor-invisible needle tips.
//   - Signature Giant Spiky Crescent-Moon Crown ("Luna espinosa") anchored off an upper bend:
//     wide jagged thorny crescent band with inward-hooking horns & delicate cellular lace holes!
//   - Signature Miniature Hanging Gothic Pendulum/Dagger dropping straight beneath a lower curve.
//   - Long graceful sweeping terminal whips framing both top and bottom ends cleanly.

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
  buildConcaveThorn,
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
import { createRng, hashSeed, valueNoise1D } from '../rng.js';

export const STYLE_ECLIPSE_META = {
  id: 'eclipse',
  index: 4,
  name: 'Eclipse',
  shortName: 'Eclipse',
  description: 'Aros lunares abiertos, media luna espinosa, cadenas orgánicas y péndulo gótico.',
  implemented: true,
};

function resolveParams(raw = {}) {
  const density = clampParam(raw.density, 64) / 100;
  const thornLen = clampParam(raw.thornLength, 68) / 100;
  const thickness = clampParam(raw.thickness, 48) / 100;
  const curvature = clampParam(raw.curvature, 74) / 100;
  const ornaments = clampParam(raw.ornaments, 72) / 100;
  const glow = clampParam(raw.glow, 12) / 100;

  return {
    density,
    thornLen,
    thickness,
    curvature,
    ornaments,
    glow,
    spineW: lerp(7.5, 16.5, thickness),
    wallW: lerp(1.15, 2.0, thickness),
    reachScale: lerp(0.68, 1.48, thornLen),
    sweepScale: lerp(0.68, 1.24, curvature),
  };
}

// Craggy open circular C-crescent ring (Images 1, 3 & 4 signature motif!)
function buildCraggyMoonArc({
  origin,
  tangent,
  side = 1,
  direction = 1,
  radius = 44,
  angleSpan = 4.2,
  baseWidth = 7.8,
  serration = 0.32,
  seed = 1,
  steps = 30,
}) {
  const T = vec.norm(vec.mul(tangent, direction));
  const N = { x: -T.y * side, y: T.x * side };
  const center = vec.add(origin, vec.mul(N, radius));
  const startAng = Math.atan2(origin.y - center.y, origin.x - center.x);

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startAng + t * angleSpan * side;
    const jitter = valueNoise1D(t * 9.5, seed) * 1.4 * Math.sin(t * Math.PI);
    pts.push({
      x: center.x + Math.cos(a) * (radius + jitter),
      y: center.y + Math.sin(a) * (radius + jitter),
    });
  }

  return buildVariableRibbon(
    pts,
    (t) => {
      const crag = 1 + serration * valueNoise1D(t * 16.0, seed + 41);
      const flare = 1 + 0.5 * Math.pow(Math.max(0, 1 - t / 0.25), 2.0);
      return Math.max(0.26, baseWidth * Math.pow(Math.max(0, 1 - t), 1.65) * flare * crag);
    },
    { sharpEnds: true },
  );
}

// Signature Giant Spiky Crescent-Moon Crown (Image 1 upper-right focal masterpiece!)
function addSpikyLunarCrown(anchor, side, scale, cfg, rng, solids, perforations) {
  const R = rng.range(72, 102) * scale * lerp(0.84, 1.14, cfg.reachScale);
  const center = { x: anchor.x + side * R * 0.62, y: anchor.y - R * 0.36 };
  const startAng = side >= 0 ? Math.PI * 0.56 : Math.PI * 0.44;
  // Dramatic deep C-eclipse wrapping >265° so its two razor horns curve boldly toward each other!
  const span = Math.PI * 1.52 * (side >= 0 ? 1 : -1);
  const steps = 42;
  const pts = [];
  const seed = rng.int(1, 99999);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startAng + t * span;
    const wobble = valueNoise1D(t * 16, seed) * 2.8 * Math.sin(t * Math.PI);
    pts.push({ x: center.x + Math.cos(a) * (R + wobble), y: center.y + Math.sin(a) * (R + wobble) });
  }

  const maxW = rng.range(26, 38) * scale * lerp(0.8, 1.18, cfg.thickness);
  const body = buildVariableRibbon(
    pts,
    (t) => {
      const belly = Math.pow(Math.sin(t * Math.PI), 0.72);
      const crag = 1 + 0.34 * Math.sin(t * 32 + seed) + 0.24 * valueNoise1D(t * 21, seed + 7);
      return Math.max(0.32, maxW * belly * crag);
    },
    { sharpEnds: true },
  );
  if (body) solids.push(body);

  const bellyIdx = Math.floor(steps * 0.44);
  solids.push(
    buildVariableRibbon(
      [anchor, pts[bellyIdx]],
      (t) => Math.max(3.4, lerp(6.8, 10.5, cfg.thickness) * (0.75 + 0.35 * Math.sin(t * Math.PI))),
      { sharpEnds: false },
    ),
  );

  // Fierce bristling curved hooks along outer AND inner jaws of the crescent!
  const frames = buildFrames(pts);
  const hookCount = Math.round(lerp(13, 21, cfg.density));
  for (let i = 1; i < hookCount; i++) {
    const t = lerp(0.10, 0.90, i / hookCount);
    const f = frameAtT(frames, t);
    if (!f) continue;
    const outward = i % 3 === 0 ? -side : side;
    const isHero = i % 4 === 0;
    const len = (isHero ? rng.range(38, 66) : rng.range(18, 38)) * scale;
    solids.push(
      buildConcaveThorn({
        origin: { x: f.x, y: f.y },
        tangent: { x: f.tx, y: f.ty },
        side: outward,
        direction: rng.chance(0.6) ? -1 : 1,
        length: len,
        baseWidth: (isHero ? rng.range(11, 16) : rng.range(7.2, 12)) * scale,
        launchAngle: rng.range(0.42, 1.02),
        sweepAngle: rng.range(0.72, 1.42) * cfg.sweepScale,
        bendSign: -1,
        concavity: 1.24,
        asymmetry: 0.30,
        rootBack: 0.65,
        steps: 14,
      }).polygon,
    );
  }

  // Organic lace perforations inside the wider crescent belly
  for (let i = 0; i < 8; i++) {
    const t = lerp(0.20, 0.80, (i + rng.range(0.15, 0.85)) / 8);
    const f = frameAtT(frames, t);
    if (!f) continue;
    const localW = maxW * Math.pow(Math.sin(t * Math.PI), 0.72);
    if (localW < 13) continue;
    perforations.push(
      buildOrganicBlob(
        { x: f.x + f.nx * rng.range(-localW * 0.14, localW * 0.14), y: f.y + f.ny * rng.range(-localW * 0.14, localW * 0.14) },
        { x: f.tx, y: f.ty },
        rng.range(6, Math.min(13, localW * 0.4)),
        rng.range(3.2, Math.min(6.2, localW * 0.2)),
        seed + i * 31,
        { kidney: 0.38, wobble: 0.3, steps: 12 },
      ),
    );
  }
}

// Signature Miniature Hanging Gothic Pendulum / Dagger (Image 1 lower-center!)
function addHangingPendulum(origin, scale, cfg, solids) {
  const s = scale;
  const stemLen = 28 * s;
  const w = lerp(2.2, 3.6, cfg.thickness) * s;

  // Fine drop stem
  solids.push(buildVariableRibbon([origin, { x: origin.x, y: origin.y + stemLen }], () => w * 0.85, { sharpEnds: false }));

  const crossY = origin.y + stemLen;
  // Upper upward-flaring horns
  for (const sx of [-1, 1]) {
    solids.push(
      buildConcaveThorn({
        origin: { x: origin.x, y: crossY },
        tangent: { x: sx, y: -0.25 },
        side: -sx,
        direction: 1,
        length: 28 * s,
        baseWidth: 5.5 * s,
        launchAngle: 0.35,
        sweepAngle: 1.15,
        bendSign: -1,
        concavity: 1.38,
        steps: 14,
      }).polygon,
    );
    // Lower delicate crescent brackets
    solids.push(
      buildConcaveThorn({
        origin: { x: origin.x, y: crossY + 12 * s },
        tangent: { x: sx, y: 0.42 },
        side: sx,
        direction: 1,
        length: 22 * s,
        baseWidth: 4.6 * s,
        launchAngle: 0.32,
        sweepAngle: 1.25,
        bendSign: -1,
        concavity: 1.42,
        steps: 12,
      }).polygon,
    );
  }

  // Hollow central diamond collar & razor-thin long vertical dagger needle!
  solids.push(buildOrganicBlob({ x: origin.x, y: crossY + 5 * s }, { x: 0, y: 1 }, 11 * s, 7.5 * s, 7, { wobble: 0.05, steps: 8 }));
  solids.push(
    buildConcaveThorn({
      origin: { x: origin.x, y: crossY + 8 * s },
      tangent: { x: 0, y: 1 },
      side: 1,
      direction: 1,
      length: 92 * s,
      baseWidth: 7.2 * s,
      launchAngle: 0,
      sweepAngle: 0,
      concavity: 1.65,
      asymmetry: 0,
      rootBack: 0.25,
      rootSplay: 1.15,
      steps: 18,
    }).polygon,
  );
}

function generateStrokeEclipse(rawStroke, cfg, globalSeed, strokeIndex) {
  if (!rawStroke?.points || rawStroke.points.length < 2) return [];
  const strokeSeed = hashSeed(globalSeed, strokeIndex * 263 + 83, rawStroke.points[0].x, rawStroke.points[0].y);
  const rng = createRng(strokeSeed);

  const smoothed = smoothStroke(rawStroke.points, { step: 5.5, laplacianPasses: 3, chaikinIters: 2, strength: 0.46 });
  if (smoothed.length < 2) return [];
  const frames = buildFrames(smoothed);
  const totalLen = frames[frames.length - 1].s;
  if (totalLen < 12) return [];

  const solids = [];
  const perforations = [];

  // 1) Craggy delicate organic backbone
  const spineRibbon = buildVariableRibbon(
    frames,
    (t, f) => {
      const env = Math.pow(Math.sin(t * Math.PI), 0.5);
      const crag = 0.65 + 0.45 * Math.abs(valueNoise1D(f.s * 0.075, strokeSeed + 17));
      const press = lerp(0.8, 1.24, clamp(f.p ?? 0.55, 0.1, 1.0));
      return Math.max(2.6, cfg.spineW * (0.45 + 0.55 * env) * crag * press);
    },
    { sharpEnds: false },
  );
  if (spineRibbon) solids.push(spineRibbon);

  // 2) Cascading cluster of CRAGGY serrated open lunar C-rings (distinctly rougher than Red!)
  const step = lerp(38, 20, cfg.density);
  let cursor = rng.range(16, 26);
  let side = rng.sign();
  while (cursor < totalLen - 16) {
    const f = frameAtS(frames, cursor);
    if (!f) break;
    const isLargeRing = rng.chance(0.22);
    const radius = (isLargeRing ? rng.range(30, 48) : rng.range(16, 28)) * cfg.reachScale;
    const arc = buildCraggyMoonArc({
      origin: { x: f.x, y: f.y },
      tangent: { x: f.tx, y: f.ty },
      side: side * (rng.chance(0.8) ? 1 : -1),
      direction: rng.chance(0.54) ? 1 : -1,
      radius,
      angleSpan: rng.range(2.8, 4.4) * lerp(0.84, 1.1, cfg.sweepScale),
      baseWidth: (isLargeRing ? rng.range(7.8, 12.2) : rng.range(6.2, 9.6)) * lerp(0.78, 1.18, cfg.thickness),
      serration: 0.48,
      seed: strokeSeed + cursor * 7,
      steps: isLargeRing ? 28 : 20,
    });
    if (arc) solids.push(arc);

    // Extra tiny barbed crescent tooth sticking off spine cluster (Images 3 & 4!)
    if (rng.chance(0.58)) {
      solids.push(
        buildConcaveThorn({
          origin: { x: f.x, y: f.y },
          tangent: { x: f.tx, y: f.ty },
          side: -side,
          direction: rng.sign(),
          length: rng.range(16, 36) * cfg.reachScale,
          baseWidth: rng.range(5.8, 9.2) * lerp(0.8, 1.18, cfg.thickness),
          launchAngle: rng.range(0.5, 1.0),
          sweepAngle: rng.range(0.8, 1.55) * cfg.sweepScale,
          bendSign: -1,
          concavity: 1.28,
          rootBack: 0.55,
          steps: 14,
        }).polygon,
      );
    }

    if (rng.chance(0.45 + cfg.density * 0.28)) {
      const opp = buildCraggyMoonArc({
        origin: { x: f.x + f.tx * rng.range(-6, 6), y: f.y + f.ty * rng.range(-6, 6) },
        tangent: { x: f.tx, y: f.ty },
        side: -side,
        direction: -1,
        radius: rng.range(13, 24) * cfg.reachScale,
        angleSpan: rng.range(2.5, 3.9),
        baseWidth: rng.range(4.8, 7.6) * lerp(0.78, 1.18, cfg.thickness),
        serration: 0.44,
        seed: strokeSeed + cursor * 13,
        steps: 18,
      });
      if (opp) solids.push(opp);
    }

    // Small organic void inside wider spine knots
    if (rng.chance(0.42)) {
      perforations.push(
        buildOrganicBlob(
          { x: f.x, y: f.y },
          { x: f.tx, y: f.ty },
          rng.range(5.5, 11.5),
          rng.range(3.5, 6.5),
          strokeSeed + cursor,
          { wobble: 0.25, steps: 10 },
        ),
      );
    }

    side = -side;
    cursor += step * (rng.chance(0.22) ? rng.range(1.26, 1.62) : rng.range(0.75, 1.16));
  }

  // 3) Signature Giant Spiky Crescent-Moon Crown (Image 1!)
  if (totalLen > 120 && cfg.ornaments > 0.24) {
    const crownF = frameAtT(frames, rng.range(0.22, 0.38));
    if (crownF) {
      const crownSide = crownF.k >= 0 ? -1 : 1;
      addSpikyLunarCrown(
        { x: crownF.x, y: crownF.y },
        crownSide,
        clamp(totalLen / 460, 0.72, 1.12),
        cfg,
        rng,
        solids,
        perforations,
      );
    }
  }

  // 4) Signature Miniature Hanging Gothic Pendulum (Image 1 lower elbow!)
  if (totalLen > 140 && cfg.ornaments > 0.32) {
    const pendF = frameAtT(frames, rng.range(0.56, 0.74));
    if (pendF) {
      addHangingPendulum(
        { x: pendF.x, y: pendF.y + 6 },
        clamp(totalLen / 460, 0.72, 1.08),
        cfg,
        solids,
      );
    }
  }

  // 5) Graceful long tapering terminal whips extending cleanly off both ends
  const fStart = frames[0];
  solids.push(
    buildCraggyMoonArc({
      origin: { x: fStart.x, y: fStart.y },
      tangent: { x: -fStart.tx, y: -fStart.ty },
      side: rng.sign(),
      direction: 1,
      radius: rng.range(155, 250) * cfg.reachScale,
      angleSpan: rng.range(0.75, 1.25),
      baseWidth: rng.range(7.2, 10.6) * lerp(0.8, 1.18, cfg.thickness),
      serration: 0.2,
      seed: strokeSeed + 901,
      steps: 26,
    }),
  );
  const fEnd = frames[frames.length - 1];
  solids.push(
    buildCraggyMoonArc({
      origin: { x: fEnd.x, y: fEnd.y },
      tangent: { x: fEnd.tx, y: fEnd.ty },
      side: rng.sign(),
      direction: 1,
      radius: rng.range(165, 265) * cfg.reachScale,
      angleSpan: rng.range(0.75, 1.22),
      baseWidth: rng.range(7.5, 11.2) * lerp(0.8, 1.18, cfg.thickness),
      serration: 0.2,
      seed: strokeSeed + 907,
      steps: 26,
    }),
  );

  // 6) Exact union -> safe organic lace perforations -> crisp hollow outline (`evenodd`)!
  const outer = unionRings(solids, { cleanDist: 0.2 });
  if (!outer.length) return [];

  let perforated = outer;
  if (perforations.length) {
    const safeZone = offsetRings(outer, -(cfg.wallW * 1.85), { joinType: 'miter', miterLimit: 2.3, cleanDist: 0.18 });
    if (safeZone.length) {
      const holeUnion = unionRings(perforations, { cleanDist: 0.15 });
      const borderBand = differenceRings(outer, safeZone, { cleanDist: 0.15 });
      const safeHoles = filterByMinArea(differenceRings(holeUnion, borderBand, { cleanDist: 0.14 }), 7.5);
      if (safeHoles.length) {
        perforated = differenceRings(outer, safeHoles, { cleanDist: 0.18 });
      }
    }
  }

  const innerVoid = offsetRings(perforated, -cfg.wallW, { joinType: 'miter', miterLimit: 2.4, cleanDist: 0.18 });
  const hollow = filterByMinArea(innerVoid, 3.0);
  return hollow.length
    ? filterByMinArea(differenceRings(perforated, hollow, { cleanDist: 0.14 }), 1.1)
    : perforated;
}

import { buildOverlapLayer } from './overlap.js';

export function generateEclipse({
  strokes = [],
  params = {},
  seed = 505,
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
    const rings = generateStrokeEclipse(s, cfg, seed, i);
    if (rings.length) strokeGroups.push(rings);
  }

  const smoothOpts = { decimals: 1, sharpCos: 0.72 };
  const layers = [];
  if (cfg.glow > 0.04) {
    const gl = buildOverlapLayer({ id: 'eclipse-glow', role: 'glow', strokeRingGroups: strokeGroups, symmetry, center, overlapMode, smoothOpts, glowStrength: cfg.glow });
    if (gl) layers.push(gl);
  }
  const body = buildOverlapLayer({ id: 'eclipse-body', role: 'primary', strokeRingGroups: strokeGroups, symmetry, center, overlapMode, smoothOpts });
  if (body) layers.push(body);

  return {
    styleId: STYLE_ECLIPSE_META.id,
    layers,
    glowStrength: cfg.glow,
    stats: { strokeCount: strokes.length, ringCount: body ? body.rings.length : 0 },
  };
}
