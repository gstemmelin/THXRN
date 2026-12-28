// ★ STYLE 5: Razor Plume / Pluma afilada
// Pure solid calligraphic feather-blade cybersigilism:
//   - Seamless bare curved quill tail (lower ~28% completely pure, single-stroke needle taper).
//   - Airy, sculpted central rachis flowing into a tall sweeping scythe apex blade.
//   - Wide forward-swept concave Y-crescent flame ribs with generous negative space.
//   - Smooth single-cubic tangential crescent arches enclosing crisp almond/sickle voids.
//   - Sparingly placed elongated tangent concave diamond hubs (zero stubby cross-nubs).
//   - 100% solid boolean union (`evenodd`), zero hollow slits, zero wireframe trusses.

import {
  buildFrames,
  clamp,
  frameAtT,
  lerp,
  sampleCubic,
  smoothStroke,
  vec,
} from '../math.js';
import {
  buildConcaveThorn,
  buildSparkle4,
  buildVariableRibbon,
  clampParam,
  ensureOrientation,
  transformLayerPaths,
} from '../geometry.js';
import {
  filterByMinArea,
  ringsToSmoothSvgPath,
  unionRings,
} from '../clipper-adapter.js';
import { createRng, hashSeed } from '../rng.js';

export const STYLE_PLUME_META = {
  id: 'plume',
  index: 5,
  name: 'Pluma afilada',
  shortName: 'Pluma',
  description: 'Cola de pluma limpia, cuchillas curvas tangentes, arcos en hoz y nodos cóncavos afilados.',
  implemented: true,
};

function resolveParams(raw = {}) {
  const density = clampParam(raw.density, 62) / 100;
  const thornLen = clampParam(raw.thornLength, 68) / 100;
  const thickness = clampParam(raw.thickness, 54) / 100;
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
    // Sculpted, airy calligraphic weights so every ribbon reads cleanly against negative space
    spineW: lerp(6.0, 13.4, thickness),
    ribW: lerp(5.0, 11.2, thickness),
    reachScale: lerp(0.74, 1.34, thornLen),
    sweepScale: lerp(0.70, 1.24, curvature),
  };
}

function pushSolid(list, ring) {
  if (!ring || ring.length < 3) return;
  list.push(ensureOrientation(ring, true));
}

// Fluid sweeping calligraphic scythe/feather blade.
// Launches nearly tangent to parent, bows cleanly outward along a single smooth cubic Bézier,
// then curls forward/inward into a razor needle tip.
function buildPlumeBlade({
  origin,
  tangent,
  side = 1,
  direction = 1,
  length = 120,
  baseWidth = 10,
  launchAngle = 0.34,
  outBulge = 0.44,
  inHook = 0.32,
  concavity = 1.44,
  rootFlare = 1.66,
  rootBack = 0.45,
  asymmetry = 0.24,
  belly = 0.2,
  steps = 28,
}) {
  const T = vec.norm(vec.mul(tangent, direction));
  const N = { x: -T.y * side, y: T.x * side };

  const p0 = {
    x: origin.x - T.x * baseWidth * rootBack,
    y: origin.y - T.y * baseWidth * rootBack,
  };

  const c1a = launchAngle * 0.44;
  const c1Dir = vec.norm(vec.add(vec.mul(T, Math.cos(c1a)), vec.mul(N, Math.sin(c1a))));
  const p1 = vec.add(p0, vec.mul(c1Dir, length * 0.36));

  const p2 = vec.add(
    vec.add(p0, vec.mul(T, length * 0.72)),
    vec.mul(N, length * outBulge),
  );

  const tipOffset = length * (outBulge - inHook * 0.62);
  const tip = vec.add(
    vec.add(p0, vec.mul(T, length * 1.04)),
    vec.mul(N, tipOffset),
  );

  const spinePts = sampleCubic(p0, p1, p2, tip, steps);
  const frames = buildFrames(spinePts);

  const outerBias = 1 + asymmetry;
  const innerBias = Math.max(0.64, 1 - asymmetry * 0.68);
  const left = [];
  const right = [];

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const flare = 1 + (rootFlare - 1) * Math.pow(Math.max(0, 1 - f.t / 0.26), 2.15);
    const body = Math.pow(Math.max(0, 1 - f.t), concavity);
    const swell = 1 + belly * Math.sin(f.t * Math.PI);
    const w = Math.max(0, baseWidth * body * flare * swell);
    const oScale = side >= 0 ? w * 0.5 * outerBias : w * 0.5 * innerBias;
    const iScale = side >= 0 ? w * 0.5 * innerBias : w * 0.5 * outerBias;
    if (i === frames.length - 1) {
      left.push({ x: f.x, y: f.y });
      right.push({ x: f.x, y: f.y });
    } else {
      left.push({ x: f.x + f.nx * oScale, y: f.y + f.ny * oScale });
      right.push({ x: f.x - f.nx * iScale, y: f.y - f.ny * iScale });
    }
  }

  const polygon = [];
  for (let i = 0; i < left.length; i++) polygon.push(left[i]);
  for (let i = right.length - 2; i >= 0; i--) polygon.push(right[i]);

  return { polygon, frames, tip, side, baseWidth, length };
}

// Single-cubic silky tangent arch enclosing crisp open crescent/almond windows.
function buildSmoothCrescentArch({
  startPt,
  endPt,
  startTan,
  endTan,
  bulge = 46,
  side = 1,
  baseThickness = 8.4,
  skew = 0.0,
  steps = 30,
}) {
  const span = vec.sub(endPt, startPt);
  const spanLen = Math.max(18, vec.len(span));
  const dir = vec.norm(span);
  const norm = { x: -dir.y * side, y: dir.x * side };
  const T0 = vec.norm(startTan);
  const T1 = vec.norm(endTan);

  const c1 = vec.add(
    vec.add(startPt, vec.mul(T0, spanLen * clamp(0.36 + skew * 0.14, 0.25, 0.52))),
    vec.mul(norm, bulge * 1.18),
  );
  const c2 = vec.add(
    vec.sub(endPt, vec.mul(T1, spanLen * clamp(0.36 - skew * 0.14, 0.25, 0.52))),
    vec.mul(norm, bulge * 1.12),
  );

  const pts = sampleCubic(startPt, c1, c2, endPt, steps);
  const frames = buildFrames(pts);

  const polygon = buildVariableRibbon(
    pts,
    (t) => {
      const endFlare = Math.pow(Math.abs(t * 2 - 1), 1.9);
      const belly = Math.sin(t * Math.PI);
      return Math.max(2.1, baseThickness * (0.40 + 0.62 * endFlare + 0.36 * belly));
    },
    { sharpEnds: false },
  );

  let apex = frames[Math.floor(frames.length * 0.5)];
  let best = -Infinity;
  for (let i = 4; i < frames.length - 4; i++) {
    const f = frames[i];
    const d = vec.dot(vec.sub(f, startPt), norm);
    if (d > best) {
      best = d;
      apex = f;
    }
  }
  return { polygon, frames, apex };
}

// Elongated tangent-aligned concave 4-point diamond flare (zero stubby cross-nubs).
function buildElongatedHub(center, tangent, rx, ry, waist = 0.25) {
  const rot = Math.atan2(tangent.y, tangent.x);
  return buildSparkle4(center, { rx, ry, waist, rotation: rot, stepsPerSide: 6 });
}

function generateStrokePlume(rawStroke, cfg, globalSeed, strokeIndex) {
  if (!rawStroke?.points || rawStroke.points.length < 2) return [];
  const strokeSeed = hashSeed(globalSeed, strokeIndex * 277 + 53, rawStroke.points[0].x, rawStroke.points[0].y);
  const rng = createRng(strokeSeed);

  const smoothed = smoothStroke(rawStroke.points, {
    step: 5,
    laplacianPasses: 4,
    chaikinIters: 2,
    strength: 0.54,
  });
  if (smoothed.length < 2) return [];

  const frames = buildFrames(smoothed);
  const totalLen = frames[frames.length - 1].s;
  if (totalLen < 14) return [];

  const sizeScale = clamp(totalLen / 560, 0.34, 1.32);
  const reach = cfg.reachScale * sizeScale;
  const sw = cfg.spineW * clamp(totalLen / 540, 0.54, 1.18);
  const rw = cfg.ribW * clamp(totalLen / 540, 0.54, 1.18);
  const solids = [];

  // 1) Prepend a seamless curved tail extension right onto the spine centerline
  //    so there is ZERO kink or step at t = 0!
  const fStart = frames[0];
  const tailExtLen = clamp(totalLen * 0.12, 16, 62) * lerp(0.84, 1.12, cfg.thornLen);
  const tailCurve = clamp(fStart.k * tailExtLen * 0.35, -0.14, 0.14);
  const tailPts = [];
  const tailSteps = 8;
  for (let i = tailSteps; i >= 1; i--) {
    const u = i / tailSteps;
    const ang = tailCurve * u * u;
    const d = tailExtLen * u;
    const tx = -fStart.tx;
    const ty = -fStart.ty;
    const nx = -ty;
    const ny = tx;
    tailPts.push({
      x: fStart.x + tx * d + nx * d * ang,
      y: fStart.y + ty * d + ny * d * ang,
      p: fStart.p ?? 0.5,
    });
  }
  const fullPts = [...tailPts, ...smoothed];
  const fullFrames = buildFrames(fullPts);

  const spineRibbon = buildVariableRibbon(
    fullFrames,
    (t, f) => {
      // Bare razor-clean quill rising smoothly from exact 0.15px tip up into full rachis
      const quillIn = Math.pow(clamp(t / 0.44, 0, 1), 1.04);
      const belly = Math.sin(clamp((t - 0.18) / 0.88, 0, 1) * Math.PI);
      const tipFade = t > 0.78 ? lerp(1, 0.68, (t - 0.78) / 0.22) : 1;
      const press = lerp(0.86, 1.16, clamp(f.p ?? 0.55, 0.1, 1.0));
      return Math.max(0.15, lerp(0.15, sw, quillIn) * (0.76 + 0.36 * belly) * tipFade * press);
    },
    { sharpEnds: true },
  );
  pushSolid(solids, spineRibbon);

  // 2) Graceful bare-tail transition barbs (lower ~30% stays pure & sculpted!)
  if (totalLen > 75) {
    const barbStart = rng.range(0.28, 0.33);
    const barbSide = rng.sign();
    const barbCount = cfg.density > 0.34 ? 2 : 1;
    for (let i = 0; i < barbCount; i++) {
      const bt = barbStart + i * rng.range(0.072, 0.098);
      const f = frameAtT(frames, bt);
      if (!f) continue;
      const side = i === 0 ? barbSide : -barbSide;
      const blade = buildPlumeBlade({
        origin: { x: f.x, y: f.y },
        tangent: { x: f.tx, y: f.ty },
        side,
        direction: 1,
        length: rng.range(72, 112) * reach * lerp(0.84, 1.12, i),
        baseWidth: rw * lerp(0.68, 0.90, i),
        launchAngle: rng.range(0.22, 0.36),
        outBulge: rng.range(0.32, 0.48) * cfg.sweepScale,
        inHook: rng.range(0.18, 0.38) * cfg.sweepScale,
        concavity: 1.5,
        rootFlare: 1.62,
        asymmetry: 0.24,
        belly: 0.2,
        steps: 24,
      });
      pushSolid(solids, blade.polygon);
    }
  }

  // 3) Smooth Tangential Crescent Arches (airy open windows hugging the spine!)
  //    Fewer, bolder, wider arches -> clean dark almond/sickle voids!
  const archCount = totalLen > 120
    ? Math.max(2, Math.round(lerp(2.0, 3.8, lerp(cfg.curvature, cfg.ornaments, 0.45)) * clamp(totalLen / 520, 0.72, 1.22)))
    : 1;
  let archSide = rng.sign();

  for (let i = 0; i < archCount; i++) {
    const startT = clamp(lerp(0.38, 0.72, archCount === 1 ? 0.5 : i / (archCount - 1)) + rng.range(-0.02, 0.02), 0.34, 0.76);
    const spanT = rng.range(0.18, 0.27);
    const endT = Math.min(0.96, startT + spanT);
    const f0 = frameAtT(frames, startT);
    const f1 = frameAtT(frames, endT);
    if (!f0 || !f1) continue;

    const spanPx = vec.dist(f0, f1);
    const bulge = Math.max(28, spanPx * rng.range(0.34, 0.52) * cfg.sweepScale);
    const arch = buildSmoothCrescentArch({
      startPt: { x: f0.x, y: f0.y },
      endPt: { x: f1.x, y: f1.y },
      startTan: { x: f0.tx, y: f0.ty },
      endTan: { x: f1.tx, y: f1.ty },
      bulge,
      side: archSide,
      baseThickness: rw * rng.range(0.74, 0.96),
      skew: rng.range(-0.32, 0.32),
      steps: 28,
    });
    pushSolid(solids, arch.polygon);

    // Sweeping dorsal flame wing surging cleanly off the crescent crest
    if (arch.apex) {
      const af = arch.apex;
      const wingLen = rng.range(98, 158) * reach * lerp(0.84, 1.12, Math.sin((i + 0.5) / archCount * Math.PI));
      pushSolid(
        solids,
        buildPlumeBlade({
          origin: { x: af.x, y: af.y },
          tangent: { x: af.tx, y: af.ty },
          side: archSide,
          direction: 1,
          length: wingLen,
          baseWidth: rw * rng.range(0.9, 1.14),
          launchAngle: rng.range(0.28, 0.52),
          outBulge: rng.range(0.38, 0.64) * cfg.sweepScale,
          inHook: rng.range(0.42, 0.85) * cfg.sweepScale,
          concavity: 1.46,
          rootFlare: 1.72,
          rootBack: 0.52,
          belly: 0.22,
          steps: 26,
        }).polygon,
      );

      // Opposing backward-curling claw completing the crisp calligraphic Y-fork
      if (rng.chance(0.72 + cfg.ornaments * 0.22)) {
        pushSolid(
          solids,
          buildPlumeBlade({
            origin: { x: af.x, y: af.y },
            tangent: { x: af.tx, y: af.ty },
            side: archSide,
            direction: -1,
            length: rng.range(54, 92) * reach,
            baseWidth: rw * rng.range(0.72, 0.94),
            launchAngle: rng.range(0.32, 0.58),
            outBulge: rng.range(0.36, 0.62) * cfg.sweepScale,
            inHook: rng.range(0.55, 0.96) * cfg.sweepScale,
            concavity: 1.5,
            rootFlare: 1.58,
            rootBack: 0.52,
            belly: 0.18,
            steps: 20,
          }).polygon,
        );
      }
    }

    archSide = -archSide;
  }

  // 4) Alternating Bold Scythe Plume Ribs & Forked Outer Flame Claws
  //    Opened launch angle + wider bulge -> lush breathing space around central spine!
  const ribCount = Math.max(3, Math.round(lerp(3.6, 6.2, cfg.density) * clamp(totalLen / 500, 0.68, 1.24)));
  let side = -archSide;

  for (let i = 0; i < ribCount; i++) {
    const u = ribCount === 1 ? 0.5 : i / (ribCount - 1);
    const t = clamp(lerp(0.42, 0.88, u) + rng.range(-0.022, 0.022), 0.36, 0.91);
    const f = frameAtT(frames, t);
    if (!f) continue;

    const env = 0.72 + 0.48 * Math.sin(u * Math.PI);
    const isHero = i % 2 === 0 || rng.chance(0.4);
    const len = (isHero ? rng.range(118, 178) : rng.range(78, 124)) * reach * env;
    const bw = rw * (isHero ? rng.range(1.0, 1.28) : rng.range(0.76, 1.0)) * lerp(0.86, 1.06, env);

    const rib = buildPlumeBlade({
      origin: { x: f.x, y: f.y },
      tangent: { x: f.tx, y: f.ty },
      side,
      direction: 1,
      length: len,
      baseWidth: bw,
      launchAngle: rng.range(0.36, 0.64) * lerp(0.88, 1.12, cfg.sweepScale),
      outBulge: rng.range(0.44, 0.76) * cfg.sweepScale,
      inHook: rng.range(0.46, 0.92) * cfg.sweepScale,
      concavity: rng.range(1.38, 1.56),
      rootFlare: rng.range(1.66, 1.96),
      asymmetry: rng.range(0.2, 0.32),
      belly: rng.range(0.18, 0.28),
      steps: 26,
    });
    pushSolid(solids, rib.polygon);

    // Sweeping Y-fork daughter blade sprouting tangentially off the curved outer flank
    if (isHero && rib.frames.length > 10 && rng.chance(0.72 + cfg.ornaments * 0.22)) {
      const spF = frameAtT(rib.frames, rng.range(0.30, 0.48));
      if (spF) {
        const spurSide = rng.chance(0.68) ? side : -side;
        pushSolid(
          solids,
          buildConcaveThorn({
            origin: { x: spF.x, y: spF.y },
            tangent: { x: spF.tx, y: spF.ty },
            side: spurSide,
            direction: rng.chance(0.78) ? 1 : -1,
            length: len * rng.range(0.40, 0.62),
            baseWidth: bw * rng.range(0.56, 0.76),
            launchAngle: rng.range(0.34, 0.64),
            sweepAngle: rng.range(0.62, 1.18) * cfg.sweepScale,
            bendSign: -1,
            concavity: 1.46,
            asymmetry: 0.22,
            rootBack: 0.58,
            rootSplay: 1.54,
            steps: 18,
          }).polygon,
        );
      }
    }

    // Only 2 elongated tangent concave diamond flares at major spine forks (clean, never stubby!)
    if (cfg.ornaments > 0.32 && (i === 1 || i === Math.floor(ribCount * 0.66))) {
      const hr = sw * rng.range(1.25, 1.62);
      pushSolid(solids, buildElongatedHub({ x: f.x, y: f.y }, { x: f.tx, y: f.ty }, hr * 1.9, hr * 0.78, 0.24));
    }

    side = -side;
  }

  // 5) Majestic Forward-Swept Master Apex Blade + Nested Flanking Claws
  //    Curve gently WITH the spine curvature upward (never stubby sideways!)
  const fEnd = frames[frames.length - 1];
  const crownSide = fEnd.k >= 0 ? 1 : -1;
  const masterLen = clamp(totalLen * rng.range(0.26, 0.34), 58, 195) * lerp(0.80, 1.22, cfg.thornLen);

  pushSolid(
    solids,
    buildPlumeBlade({
      origin: { x: fEnd.x, y: fEnd.y },
      tangent: { x: fEnd.tx, y: fEnd.ty },
      side: crownSide,
      direction: 1,
      length: masterLen,
      baseWidth: sw * 1.12,
      launchAngle: 0.04,
      outBulge: rng.range(0.14, 0.24) * cfg.sweepScale,
      inHook: rng.range(0.32, 0.56) * cfg.sweepScale,
      concavity: 1.42,
      rootFlare: 1.42,
      rootBack: 0.85,
      asymmetry: 0.26,
      belly: 0.24,
      steps: 28,
    }).polygon,
  );

  // Nested crescent wing hugging the opposite upper shoulder
  const fNeck = frameAtT(frames, 0.84) || fEnd;
  pushSolid(
    solids,
    buildPlumeBlade({
      origin: { x: fNeck.x, y: fNeck.y },
      tangent: { x: fNeck.tx, y: fNeck.ty },
      side: -crownSide,
      direction: 1,
      length: masterLen * rng.range(0.76, 0.94),
      baseWidth: rw * 1.04,
      launchAngle: rng.range(0.24, 0.42),
      outBulge: rng.range(0.40, 0.58) * cfg.sweepScale,
      inHook: rng.range(0.72, 1.08) * cfg.sweepScale,
      concavity: 1.48,
      rootFlare: 1.62,
      rootBack: 0.64,
      belly: 0.22,
      steps: 24,
    }).polygon,
  );

  // Inner curved crown talon rising gracefully inside the master tip
  pushSolid(
    solids,
    buildPlumeBlade({
      origin: { x: fEnd.x - fEnd.tx * 20, y: fEnd.y - fEnd.ty * 20 },
      tangent: { x: fEnd.tx, y: fEnd.ty },
      side: crownSide,
      direction: 1,
      length: masterLen * rng.range(0.48, 0.64),
      baseWidth: rw * 0.84,
      launchAngle: rng.range(0.26, 0.42),
      outBulge: rng.range(0.28, 0.44) * cfg.sweepScale,
      inHook: rng.range(0.50, 0.82) * cfg.sweepScale,
      concavity: 1.5,
      rootFlare: 1.54,
      rootBack: 0.62,
      belly: 0.18,
      steps: 18,
    }).polygon,
  );

  const merged = unionRings(solids, { cleanDist: 0.2 });
  return filterByMinArea(merged, 1.0);
}

import { buildOverlapLayer } from './overlap.js';

export function generatePlume({
  strokes = [],
  params = {},
  seed = 707,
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
    const rings = generateStrokePlume(s, cfg, seed, i);
    if (rings.length) strokeGroups.push(rings);
  }

  const smoothOpts = { decimals: 1, sharpCos: 0.58 };
  const layers = [];
  if (cfg.glow > 0.04) {
    const gl = buildOverlapLayer({ id: 'plume-glow', role: 'glow', strokeRingGroups: strokeGroups, symmetry, center, overlapMode, smoothOpts, glowStrength: cfg.glow });
    if (gl) layers.push(gl);
  }
  const body = buildOverlapLayer({ id: 'plume-body', role: 'primary', strokeRingGroups: strokeGroups, symmetry, center, overlapMode, smoothOpts });
  if (body) layers.push(body);

  return {
    styleId: STYLE_PLUME_META.id,
    layers,
    glowStrength: cfg.glow,
    stats: { strokeCount: strokes.length, ringCount: body ? body.rings.length : 0 },
  };
}
