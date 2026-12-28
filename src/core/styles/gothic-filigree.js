// ★ STYLE 2: Filigrana gótica (Gothic Filigree)
// Visual DNA derived strictly from user Reference Image 2:
//   - Graceful sweeping S-curve backbone rendered as delicate hollow double-outlined vines.
//   - Dense yet airy scrolling C-volutes & S-scrolls curling tangentially off both sides,
//     accented with crisp tiny gothic leaf notches & inner barbs.
//   - Dramatic long sweeping scythe-like curved blades/leaves erupting from the waist & flanks,
//     extending boldly into negative space.
//   - Ornate symmetrical Gothic central cross/medallion ornament docked cleanly beside the waist
//     (razor-sharp vertical spear axis, mirrored fleur-de-lis scroll wings & inward curls).
//   - Crozier hook at start and twin sweeping scythe flourishes at end.
//   - Exact ClipperLib union + negative miter offset (`evenodd`) for crisp hollow double outlines
//     with zero seam crossings at any scroll junction.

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
  buildVariableRibbon,
  clampParam,
  sampleSpiralCurve,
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

export const STYLE_GOTHIC_FILIGREE_META = {
  id: 'gothic-filigree',
  index: 1,
  name: 'Filigrana gótica',
  shortName: 'Filigrana',
  description: 'Enredaderas en espiral y en S, volutas de doble contorno, hojas guadaña y ornamento central.',
  implemented: true,
};

function resolveParams(raw = {}) {
  const density = clampParam(raw.density, 62) / 100;
  const thornLen = clampParam(raw.thornLength, 66) / 100;
  const thickness = clampParam(raw.thickness, 48) / 100;
  const curvature = clampParam(raw.curvature, 72) / 100;
  const ornaments = clampParam(raw.ornaments, 70) / 100;
  const glow = clampParam(raw.glow, 18) / 100;

  return {
    density,
    thornLen,
    thickness,
    curvature,
    ornaments,
    glow,
    vineW: lerp(6.2, 11.4, thickness),
    wallW: lerp(1.18, 2.15, thickness),
    reachScale: lerp(0.66, 1.48, thornLen),
    curlScale: lerp(0.58, 1.28, curvature),
  };
}

// Add a graceful tangent spiral vine + optional tiny gothic reverse leaf-notches along its back.
function addScrollVine({
  origin,
  tangent,
  side,
  direction = 1,
  length = 64,
  baseW = 7.4,
  totalTurn = 3.2,
  tighten = 0.72,
  barbs = true,
  solids,
  cfg,
  rng,
}) {
  const pts = sampleSpiralCurve({
    origin,
    tangent,
    side,
    direction,
    length,
    totalTurn: totalTurn * cfg.curlScale,
    tighten,
    steps: 26,
  });

  const ribbon = buildVariableRibbon(
    pts,
    (t) => {
      // Slightly swells gracefully on the sweeping shoulder, then tapers to a sharp delicate needle tip
      const shoulder = 1 + 0.16 * Math.sin(t * Math.PI * 0.9);
      return Math.max(0.35, baseW * shoulder * Math.pow(Math.max(0, 1 - t), 0.92));
    },
    { sharpEnds: true },
  );
  if (ribbon) solids.push(ribbon);

  if (barbs && length > 34) {
    const frames = buildFrames(pts);
    const barbCount = rng.int(1, cfg.density > 0.45 ? 3 : 2);
    for (let i = 0; i < barbCount; i++) {
      const bt = lerp(0.18, 0.62, (i + rng.range(0.15, 0.85)) / barbCount);
      const f = frameAtT(frames, bt);
      if (!f) continue;
      // Outer flicked leaf-notch giving that carved Victorian-gothic vine texture!
      const bSide = i % 2 === 0 ? -side : side;
      solids.push(
        buildConcaveThorn({
          origin: { x: f.x, y: f.y },
          tangent: { x: f.tx, y: f.ty },
          side: bSide,
          direction: rng.chance(0.55) ? -1 : 1,
          length: rng.range(14, 28) * lerp(0.75, 1.2, cfg.reachScale),
          baseWidth: Math.max(3.6, baseW * rng.range(0.52, 0.78)),
          launchAngle: rng.range(0.45, 0.88),
          sweepAngle: rng.range(0.55, 1.15) * cfg.curlScale,
          bendSign: -1,
          concavity: 1.48,
          asymmetry: 0.25,
          rootBack: 0.45,
          rootSplay: 1.16,
          steps: 14,
        }).polygon,
      );
    }
  }
  return pts;
}

// Build an airy, sculpted Gothic Cathedral Cross / Fleur-de-lis ornament (zero tangled cage!).
function addGothicCenterMedallion(center, scale, cfg, solids) {
  const s = scale;
  const wMain = lerp(5.2, 8.8, cfg.thickness) * s;

  // 1) Long razor-sharp vertical spear axis
  solids.push(
    buildConcaveThorn({
      origin: { x: center.x, y: center.y + 8 * s },
      tangent: { x: 0, y: -1 },
      side: 1,
      direction: 1,
      length: 84 * s,
      baseWidth: wMain * 1.15,
      launchAngle: 0,
      sweepAngle: 0,
      concavity: 1.55,
      asymmetry: 0,
      rootBack: 0.1,
      rootSplay: 1.25,
      steps: 18,
    }).polygon,
  );
  solids.push(
    buildConcaveThorn({
      origin: { x: center.x, y: center.y - 8 * s },
      tangent: { x: 0, y: 1 },
      side: 1,
      direction: 1,
      length: 132 * s,
      baseWidth: wMain * 1.18,
      launchAngle: 0,
      sweepAngle: 0,
      concavity: 1.48,
      asymmetry: 0,
      rootBack: 0.1,
      rootSplay: 1.25,
      steps: 22,
    }).polygon,
  );

  // Small sharp diamond collar near lower spear shaft
  const collarY = center.y + 72 * s;
  for (const sx of [-1, 1]) {
    solids.push(
      buildConcaveThorn({
        origin: { x: center.x, y: collarY },
        tangent: { x: sx, y: 0 },
        side: 1,
        direction: 1,
        length: 19 * s,
        baseWidth: 5.5 * s,
        launchAngle: 0,
        sweepAngle: 0,
        concavity: 1.38,
        asymmetry: 0,
        steps: 10,
      }).polygon,
    );
  }

  // 2) Wide graceful cathedral crossbar + open outward-flaring C-wings (ample negative space!)
  for (const sx of [-1, 1]) {
    solids.push(
      buildVariableRibbon(
        [{ x: center.x, y: center.y - 2 * s }, { x: center.x + sx * 48 * s, y: center.y - 2 * s }],
        (t) => Math.max(1.2, wMain * (0.94 - 0.56 * t)),
        { sharpEnds: false },
      ),
    );

    // Sweeping upper crown horn arching gracefully outward then curling back in!
    const upperPts = sampleSpiralCurve({
      origin: { x: center.x + sx * 12 * s, y: center.y - 2 * s },
      tangent: { x: sx * 0.42, y: -0.91 },
      side: sx,
      direction: 1,
      length: 58 * s,
      totalTurn: 2.35,
      tighten: 0.62,
      steps: 20,
    });
    solids.push(
      buildVariableRibbon(upperPts, (t) => Math.max(0.4, wMain * 0.8 * Math.pow(1 - t, 0.86)), { sharpEnds: true }),
    );

    // Crisp outer gothic C-finials flaring AWAY from the center (never tangling inward!)
    for (const sy of [-1, 1]) {
      const tipPts = sampleSpiralCurve({
        origin: { x: center.x + sx * 44 * s, y: center.y - 2 * s },
        tangent: { x: sx * 0.25, y: sy * 0.96 },
        side: -sx * sy,
        direction: 1,
        length: 36 * s,
        totalTurn: 2.25,
        tighten: 0.68,
        steps: 16,
      });
      solids.push(
        buildVariableRibbon(tipPts, (t) => Math.max(0.4, wMain * 0.72 * Math.pow(1 - t, 0.86)), { sharpEnds: true }),
      );
    }

    // Graceful downward fleur-de-lis scroll sweeping wide below the arm
    const lowerPts = sampleSpiralCurve({
      origin: { x: center.x + sx * 12 * s, y: center.y + 6 * s },
      tangent: { x: sx * 0.86, y: 0.52 },
      side: sx,
      direction: 1,
      length: 48 * s,
      totalTurn: 2.75,
      tighten: 0.68,
      steps: 18,
    });
    solids.push(
      buildVariableRibbon(lowerPts, (t) => Math.max(0.4, wMain * 0.74 * Math.pow(1 - t, 0.88)), { sharpEnds: true }),
    );
  }
}

function generateStrokeFiligree(rawStroke, cfg, globalSeed, strokeIndex) {
  if (!rawStroke?.points || rawStroke.points.length < 2) return [];
  const strokeSeed = hashSeed(globalSeed, strokeIndex * 229 + 41, rawStroke.points[0].x, rawStroke.points[0].y);
  const rng = createRng(strokeSeed);

  const smoothed = smoothStroke(rawStroke.points, { step: 5.5, laplacianPasses: 4, chaikinIters: 2, strength: 0.5 });
  if (smoothed.length < 2) return [];
  const frames = buildFrames(smoothed);
  const totalLen = frames[frames.length - 1].s;
  if (totalLen < 12) return [];

  const solids = [];

  // 1) Graceful flowing double-outlined main vine spine
  const spineRibbon = buildVariableRibbon(
    frames,
    (t, f) => {
      const pulse = 0.5 + 0.5 * valueNoise1D(f.s * 0.032, strokeSeed + 7);
      const env = Math.sin(t * Math.PI);
      const press = lerp(0.82, 1.24, clamp(f.p ?? 0.55, 0.1, 1.0));
      return Math.max(2.6, cfg.vineW * (0.72 + 0.36 * pulse) * (0.48 + 0.52 * Math.pow(env, 0.45)) * press);
    },
    { sharpEnds: false },
  );
  if (spineRibbon) solids.push(spineRibbon);

  // 2) Intertwining secondary companion vine braiding gently along part of the spine
  if (totalLen > 140 && cfg.ornaments > 0.25) {
    const startT = rng.range(0.12, 0.28);
    const endT = rng.range(0.72, 0.88);
    const subPts = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      const f = frameAtT(frames, lerp(startT, endT, u));
      if (!f) continue;
      const braid = Math.sin(u * Math.PI * rng.range(2.2, 3.0)) * rng.range(10, 18) * Math.sin(u * Math.PI);
      subPts.push({ x: f.x + f.nx * braid, y: f.y + f.ny * braid });
    }
    if (subPts.length >= 4) {
      solids.push(
        buildVariableRibbon(subPts, (u) => Math.max(1.0, cfg.vineW * 0.72 * Math.pow(Math.sin(u * Math.PI), 0.55)), {
          sharpEnds: true,
        }),
      );
    }
  }

  // 3) Rhythmic tangent C-scrolls, S-scrolls, and occasional sweeping scythe blades!
  const step = lerp(52, 26, cfg.density);
  let cursor = rng.range(22, 36);
  let side = rng.sign();
  let scythesPlaced = 0;
  const maxScythes = Math.max(2, Math.round(lerp(2, 4.5, cfg.ornaments)));

  while (cursor < totalLen - 22) {
    const f = frameAtS(frames, cursor);
    if (!f) break;

    const curlSide = side * (rng.chance(0.84) ? 1 : -1);
    const isScythe =
      scythesPlaced < maxScythes &&
      f.t > 0.26 &&
      f.t < 0.84 &&
      rng.chance(0.22 + cfg.ornaments * 0.22);

    if (isScythe) {
      // Dramatic sweeping scythe-leaf arc (Signature Image 2 right-flank blades!)
      scythesPlaced++;
      const sLen = rng.range(92, 168) * cfg.reachScale;
      const sW = rng.range(7.8, 12.2) * lerp(0.8, 1.2, cfg.thickness);
      solids.push(
        buildConcaveThorn({
          origin: { x: f.x, y: f.y },
          tangent: { x: f.tx, y: f.ty },
          side: curlSide,
          direction: rng.chance(0.65) ? 1 : -1,
          length: sLen,
          baseWidth: sW,
          launchAngle: rng.range(0.35, 0.78),
          sweepAngle: rng.range(0.85, 1.55) * cfg.curlScale,
          bendSign: -1, // sweeping crescent arc curving gracefully back!
          concavity: 1.24,
          asymmetry: 0.30,
          rootBack: 0.55,
          rootSplay: 1.24,
          steps: 28,
        }).polygon,
      );
    } else {
      // Primary lush curling spiral volute (generous sweep like Image 2!)
      const len = rng.range(68, 126) * cfg.reachScale;
      const turn = rng.range(3.2, 4.9);
      const pts = addScrollVine({
        origin: { x: f.x, y: f.y },
        tangent: { x: f.tx, y: f.ty },
        side: curlSide,
        direction: rng.chance(0.56) ? 1 : -1,
        length: len,
        baseW: cfg.vineW * rng.range(0.82, 1.08),
        totalTurn: turn,
        tighten: rng.range(0.58, 0.78),
        barbs: true,
        solids,
        cfg,
        rng,
      });

      // Occasional secondary counter-curl branching tangentially from outer shoulder (S-scroll!)
      if (pts.length > 6 && rng.chance(0.36 + cfg.density * 0.28)) {
        const subF = frameAtT(buildFrames(pts), rng.range(0.28, 0.5));
        if (subF) {
          addScrollVine({
            origin: { x: subF.x, y: subF.y },
            tangent: { x: subF.tx, y: subF.ty },
            side: -curlSide,
            direction: 1,
            length: len * rng.range(0.45, 0.68),
            baseW: cfg.vineW * 0.64,
            totalTurn: rng.range(2.1, 3.2),
            tighten: 0.7,
            barbs: false,
            solids,
            cfg,
            rng,
          });
        }
      }
    }

    // Small opposite accent curl to keep lush gothic balance without symmetry stiffness
    if (rng.chance(0.38 + cfg.density * 0.28)) {
      addScrollVine({
        origin: { x: f.x, y: f.y },
        tangent: { x: f.tx, y: f.ty },
        side: -curlSide,
        direction: -1,
        length: rng.range(28, 52) * cfg.reachScale,
        baseW: cfg.vineW * 0.66,
        totalTurn: rng.range(2.1, 3.2),
        tighten: 0.68,
        barbs: rng.chance(0.45),
        solids,
        cfg,
        rng,
      });
    }

    side = -side;
    cursor += step * (rng.chance(0.18) ? rng.range(1.25, 1.6) : rng.range(0.75, 1.18));
  }

  // 4) Signature Ornate Gothic Central Cross/Medallion docked cleanly beside the waist!
  if (totalLen > 120 && cfg.ornaments > 0.22) {
    const midF = frameAtT(frames, rng.range(0.42, 0.56));
    if (midF) {
      // Place gently on the open side of the S-curve waist
      const dockSide = midF.k >= 0 ? 1 : -1;
      const offset = clamp(totalLen * 0.19, 68, 108) * dockSide;
      const medCenter = {
        x: midF.x + midF.nx * offset,
        y: midF.y + midF.ny * offset * 0.25,
      };
      const medScale = clamp(totalLen / 460, 0.68, 1.16) * lerp(0.8, 1.18, cfg.ornaments);
      addGothicCenterMedallion(medCenter, medScale, cfg, solids);

      // Delicate gothic vine bridge connecting medallion cleanly to main spine!
      solids.push(
        buildVariableRibbon(
          [{ x: midF.x, y: midF.y }, { x: medCenter.x, y: medCenter.y - 2 * medScale }],
          (u) => Math.max(2.0, cfg.vineW * (0.72 - 0.15 * Math.sin(u * Math.PI))),
          { sharpEnds: false },
        ),
      );
    }
  }

  // 5) Terminal remates: sweeping crozier scroll at start, twin curving scythe tails at end!
  const fStart = frames[0];
  addScrollVine({
    origin: { x: fStart.x, y: fStart.y },
    tangent: { x: -fStart.tx, y: -fStart.ty },
    side: rng.sign(),
    direction: 1,
    length: rng.range(72, 118) * cfg.reachScale,
    baseW: cfg.vineW * 0.96,
    totalTurn: rng.range(2.6, 3.8),
    tighten: 0.62,
    barbs: true,
    solids,
    cfg,
    rng,
  });

  const fEnd = frames[frames.length - 1];
  const eSide = rng.sign();
  // Primary sweeping bottom scythe tail
  solids.push(
    buildConcaveThorn({
      origin: { x: fEnd.x, y: fEnd.y },
      tangent: { x: fEnd.tx, y: fEnd.ty },
      side: eSide,
      direction: 1,
      length: rng.range(115, 195) * cfg.reachScale,
      baseWidth: cfg.vineW * 1.05,
      launchAngle: 0.04,
      sweepAngle: rng.range(0.55, 1.05) * cfg.curlScale,
      bendSign: 1,
      concavity: 1.25,
      asymmetry: 0.18,
      rootBack: 0.85,
      rootSplay: 1.05,
      steps: 28,
    }).polygon,
  );
  // Secondary twin parallel curving tail (signature Image 2 lower flourish!)
  const twinAnchor = frameAtS(frames, Math.max(6, totalLen - rng.range(26, 48))) || fEnd;
  solids.push(
    buildConcaveThorn({
      origin: { x: twinAnchor.x, y: twinAnchor.y },
      tangent: { x: twinAnchor.tx, y: twinAnchor.ty },
      side: eSide,
      direction: 1,
      length: rng.range(78, 138) * cfg.reachScale,
      baseWidth: cfg.vineW * 0.82,
      launchAngle: rng.range(0.24, 0.52),
      sweepAngle: rng.range(0.65, 1.22) * cfg.curlScale,
      bendSign: 1,
      concavity: 1.32,
      asymmetry: 0.22,
      rootBack: 0.5,
      rootSplay: 1.15,
      steps: 24,
    }).polygon,
  );

  // 6) EXACT UNION + NEGATIVE MITER OFFSET => unbroken hollow double-outlined filigree!
  const merged = unionRings(solids, { cleanDist: 0.2 });
  if (!merged.length) return [];
  const inner = offsetRings(merged, -cfg.wallW, { joinType: 'miter', miterLimit: 2.5, cleanDist: 0.18 });
  const holes = filterByMinArea(inner, 3.0);
  return holes.length
    ? filterByMinArea(differenceRings(merged, holes, { cleanDist: 0.15 }), 1.2)
    : merged;
}

import { buildOverlapLayer } from './overlap.js';

export function generateGothicFiligree({
  strokes = [],
  params = {},
  seed = 202,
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
    const rings = generateStrokeFiligree(s, cfg, seed, i);
    if (rings.length) strokeGroups.push(rings);
  }

  const smoothOpts = { decimals: 1, sharpCos: 0.72 };
  const layers = [];
  if (cfg.glow > 0.04) {
    const gl = buildOverlapLayer({ id: 'filigree-glow', role: 'glow', strokeRingGroups: strokeGroups, symmetry, center, overlapMode, smoothOpts, glowStrength: cfg.glow });
    if (gl) layers.push(gl);
  }
  const body = buildOverlapLayer({ id: 'filigree-body', role: 'primary', strokeRingGroups: strokeGroups, symmetry, center, overlapMode, smoothOpts });
  if (body) layers.push(body);

  return {
    styleId: STYLE_GOTHIC_FILIGREE_META.id,
    layers,
    glowStrength: cfg.glow,
    stats: { strokeCount: strokes.length, ringCount: body ? body.rings.length : 0 },
  };
}
