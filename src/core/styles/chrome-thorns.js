// ★ STYLE 4: Espinas cromadas (Chrome Thorns) — V2 High-Craft Engine
// Visual DNA derived strictly from user Reference Image 4:
//   - Bold, razor-sharp monochrome liquid-chrome silhouette (graphic white carved metal on black;
//     clean binary stencil black on white; true transparent holes via `evenodd` compound paths).
//   - Articulated skeletal spine of interlocking flared vertebrae & crescent claws (swells boldly
//     at bends into sculpted crests, pinches sharply into tight necks, with seamless flowing roots).
//   - Dramatic curved scythe-thorns & forked V-claws sprouting strictly tangent at acute angles,
//     creating arched negative-space bays and interlocking eye-loops around major bends.
//   - Sleek ultra-long sweeping curved needle-lances emerging seamlessly from terminals and bends
//     (zero blunt steps!) with crisp staggered longitudinal/oblique chrome-glint breaks.
//   - Sculpted metallic interior ("brillos internos"): sharp tapered negative-space reflection
//     slashes & fractured slivers carved INSIDE bold white metal — NOT thin hollow pipes!

import {
  buildFrames,
  clamp,
  findCurvaturePeaks,
  frameAtS,
  frameAtT,
  lerp,
  smoothStroke,
  vec,
} from '../math.js';
import {
  buildArchLoop,
  buildConcaveThorn,
  buildPointedLens,
  buildRazorCut,
  buildSlantBar,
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

export const STYLE_CHROME_THORNS_META = {
  id: 'chrome-thorns',
  index: 2,
  name: 'Espinas cromadas',
  shortName: 'Espinas',
  description: 'Agujas largas y agresivas, ángulos cerrados y metal afilado con cortes de brillo interno.',
  implemented: true,
};

// Map slider parameters (0..100) to sculptural metallic tuning values.
function resolveParams(raw = {}) {
  const density = clampParam(raw.density, 62) / 100;
  const thornLen = clampParam(raw.thornLength, 70) / 100;
  const thickness = clampParam(raw.thickness, 54) / 100;
  const curvature = clampParam(raw.curvature, 66) / 100;
  const ornaments = clampParam(raw.ornaments, 65) / 100;
  const glow = clampParam(raw.glow, 18) / 100;

  return {
    density,
    thornLen,
    thickness,
    curvature,
    ornaments,
    glow,
    // Bold graphic chrome proportions inspired directly by Image 4
    spineMaxW: lerp(18, 38, thickness),
    spineMinW: lerp(5.5, 13.5, thickness),
    // Thicker outer metal wall => reads as carved solid liquid chrome, NOT thin wireframe!
    rimWidth: lerp(2.6, 5.2, thickness),
    thornScale: lerp(0.62, 1.52, thornLen),
    lanceScale: lerp(0.72, 1.62, thornLen) * lerp(0.86, 1.24, ornaments),
    // Slightly fuller concave blade bodies so scythes read bold & razor-carved (like Image 4)!
    concavityBase: lerp(1.18, 1.62, curvature),
    sweepScale: lerp(0.58, 1.52, curvature),
  };
}

// Inject subtle sculpted vertebral articulation on straighter strokes so even
// a straight line explodes into dynamic twisted chrome vertebrae while honoring the path.
function injectVertebralEnergy(frames, curvature, strokeSeed, rng) {
  const n = frames.length;
  if (n < 4) return frames;

  let avgAbsK = 0;
  for (const f of frames) avgAbsK += Math.abs(f.k);
  avgAbsK /= n;
  const straightBoost = clamp(1 - avgAbsK / 0.011, 0.28, 1.0);
  const totalLen = frames[n - 1].s;
  const amp = clamp(totalLen * 0.052, 6, 28) * (0.34 + curvature * 0.66) * straightBoost;
  const freq = lerp(0.017, 0.029, rng.next());
  const phase = rng.range(0, Math.PI * 2);

  const displaced = frames.map((f) => {
    const endFade = Math.sin(f.t * Math.PI);
    const wave =
      Math.sin(f.s * freq + phase) * 0.58 +
      valueNoise1D(f.s * 0.022, strokeSeed) * 0.62;
    const shift = wave * amp * Math.pow(endFade, 0.5);
    return {
      x: f.x + f.nx * shift,
      y: f.y + f.ny * shift,
      p: f.p,
    };
  });
  return buildFrames(displaced);
}

// Sculpted muscular spine width profile with fierce knuckle swells & tight necks.
// NOTE: Ends stay cleanly sized (`startEndW`) so terminal lances emerge SEAMLESSLY with ZERO blunt step!
function buildSpineWidthProfile(frames, peaks, cfg, strokeSeed, startEndW, endEndW) {
  const peakS = peaks.map((pk) => pk.s);
  const totalLen = Math.max(1, frames[frames.length - 1].s);
  const extraCount = Math.max(2, Math.floor(totalLen / lerp(76, 44, cfg.density)));
  for (let i = 1; i <= extraCount; i++) {
    const s = (i / (extraCount + 1)) * totalLen;
    if (peakS.every((ps) => Math.abs(ps - s) > 28)) peakS.push(s);
  }

  return (t, f) => {
    let swell = 0;
    for (let i = 0; i < peakS.length; i++) {
      const d = Math.abs(f.s - peakS[i]);
      if (d < 42) {
        const u = 1 - d / 42;
        swell = Math.max(swell, Math.pow(u, 1.9));
      }
    }
    const noisePulse = 0.5 + 0.5 * valueNoise1D(f.s * 0.05, strokeSeed + 71);
    const pressureMod = lerp(0.80, 1.28, clamp(f.p ?? 0.55, 0.1, 1.0));
    const coreW = lerp(cfg.spineMinW, cfg.spineMaxW, swell * 0.78 + noisePulse * 0.28) * pressureMod;

    // Blend smoothly toward exact terminal lance base widths so the union has ZERO step/shelf!
    const blendDist = Math.min(38, totalLen * 0.18);
    if (f.s < blendDist) {
      const u = clamp(f.s / blendDist, 0, 1);
      const s = u * u * (3 - 2 * u);
      return lerp(startEndW, coreW, s);
    }
    if (totalLen - f.s < blendDist) {
      const u = clamp((totalLen - f.s) / blendDist, 0, 1);
      const s = u * u * (3 - 2 * u);
      return lerp(endEndW, coreW, s);
    }
    return coreW;
  };
}

// Build a smooth seamless terminal lance starting EXACTLY from the endpoint frame
// and matching the spine's exact exit width `baseWidth` (guaranteed zero flat shelf!).
function buildTerminalLance({
  origin,
  tangent,
  side = 1,
  length = 180,
  baseWidth = 10,
  sweepAngle = 0.28,
  bendSign = 1,
  concavity = 1.38,
  asymmetry = 0.14,
  steps = 30,
}) {
  return buildConcaveThorn({
    origin,
    tangent,
    side,
    direction: 1,
    length,
    baseWidth,
    launchAngle: 0.03,     // EXACT collinear continuation of spine tangent!
    sweepAngle,
    bendSign,
    concavity,
    asymmetry,
    rootBack: 0.85,        // deeply overlaps spine end for silky watertight union
    rootSplay: 1.06,       // NO hammerhead bulge!
    steps,
  });
}

// Carve staggered chrome-glint gaps & twin parallel highlight slits along long sweeping needles
// (directly capturing the glistening broken shafts at the bottom of Reference Image 4).
function collectLanceBreaks(thorn, cfg, rng) {
  const cuts = [];
  if (thorn.length < 75 || cfg.ornaments < 0.08) return cuts;

  const totalS = thorn.frames[thorn.frames.length - 1].s;
  const count = Math.max(2, Math.min(6, Math.floor((thorn.length / 54) * lerp(0.55, 1.3, cfg.ornaments))));
  for (let i = 0; i < count; i++) {
    const tCenter = lerp(0.32, 0.82, (i + rng.range(0.18, 0.82)) / count);
    if (rng.chance(0.16)) continue;
    const f = frameAtS(thorn.frames, tCenter * totalS);
    if (!f) continue;
    const w = thorn.widthFn(f.t);
    if (w < 1.1) continue;

    // Alternate crisp oblique light-dropout gaps & sleek longitudinal chrome splits
    if (w > 3.2 && rng.chance(0.52)) {
      cuts.push(
        buildSlantBar(
          { x: f.x, y: f.y },
          { x: f.tx, y: f.ty },
          rng.range(12, 26),
          w * rng.range(0.30, 0.42),
          rng.range(-0.25, 0.25),
        ),
      );
    } else if (rng.chance(0.75)) {
      // Clean thin diagonal gap creating shimmering dashed needle segments
      cuts.push(
        buildSlantBar(
          { x: f.x, y: f.y },
          { x: f.tx, y: f.ty },
          rng.range(3.2, 7.0),
          w * 2.8 + 4.0,
          rng.range(0.5, 1.25) * rng.sign(),
        ),
      );
    }
  }
  return cuts;
}

// Sculpt angular chrome fracture ridges slicing the negative-space core into sharp,
// asymmetric liquid-metal reflection shards (pure binary ink chrome, zero flat wireframe look!).
function collectChromeFractures(frames, stations, cfg, rng) {
  const bridges = [];
  const totalLen = frames[frames.length - 1].s;

  // Bold diagonal metallic rib dividers across every swollen joint
  for (const st of stations) {
    const f = st.frame;
    if (!f) continue;
    const nCut = rng.int(1, 2);
    for (let i = 0; i < nCut; i++) {
      const angOffset = rng.range(0.35, 1.08) * rng.sign();
      const dir = vec.rot({ x: f.tx, y: f.ty }, angOffset);
      const jitter = rng.range(-10, 10);
      const c = { x: f.x + f.tx * jitter, y: f.y + f.ty * jitter };
      bridges.push(
        buildRazorCut(
          c,
          dir,
          cfg.spineMaxW * rng.range(1.2, 2.2),
          rng.range(2.8, 4.9) * lerp(0.8, 1.25, cfg.thickness),
        ),
      );
    }
  }

  // Longitudinal asymmetric steel-crest streaks running down thick spine spans
  const ridgeStep = lerp(58, 30, cfg.ornaments);
  for (let s = 18; s < totalLen - 18; s += ridgeStep * rng.range(0.7, 1.3)) {
    const f = frameAtS(frames, s);
    if (!f) continue;
    const dir = vec.rot({ x: f.tx, y: f.ty }, rng.range(-0.28, 0.28));
    const off = rng.range(-3.0, 3.0);
    bridges.push(
      buildRazorCut(
        { x: f.x + f.nx * off, y: f.y + f.ny * off },
        dir,
        rng.range(18, 40),
        rng.range(2.0, 3.6) * lerp(0.8, 1.25, cfg.thickness),
      ),
    );
  }
  return bridges;
}

// Add a razor concave thorn + nested counter-barbs + sculpted internal specular shard.
function pushThornFamily({
  thornSpec,
  depth,
  maxDepth,
  solids,
  extraCarvings,
  lanceBreaks,
  cfg,
  rng,
  isLance = false,
  customThorn = null,
}) {
  const thorn = customThorn || buildConcaveThorn(thornSpec);
  solids.push(thorn.polygon);

  // Sculpt sharp internal black specular slash inside wide thorn bases!
  if (thorn.baseWidth >= 10.5 && thorn.length >= 36) {
    const shardT = rng.range(0.16, 0.36);
    const f = frameAtT(thorn.frames, shardT);
    if (f) {
      const localW = thorn.widthFn(shardT);
      if (localW >= 7.2) {
        const shardLen = Math.min(thorn.length * rng.range(0.28, 0.46), 46);
        const shardW = localW * rng.range(0.26, 0.40);
        extraCarvings.push(
          buildPointedLens(
            { x: f.x + f.nx * rng.range(-0.8, 0.8), y: f.y + f.ny * rng.range(-0.8, 0.8) },
            { x: f.tx, y: f.ty },
            shardLen,
            shardW,
            rng.range(-2.0, 2.0),
            9,
          ),
        );
      }
    }
  }

  if (isLance) {
    lanceBreaks.push(...collectLanceBreaks(thorn, cfg, rng));
  }

  // Nested forked V-claws & aggressive counter-hooks growing tangentially off primary blades!
  if (depth < maxDepth && thorn.length > 36) {
    const prob = isLance ? 0.55 + cfg.ornaments * 0.36 : 0.48 + cfg.density * 0.34 + cfg.ornaments * 0.16;
    const forkCount = rng.chance(prob) ? (isLance && rng.chance(0.45) ? 2 : 1) : 0;

    for (let i = 0; i < forkCount; i++) {
      const attachT = isLance ? rng.range(0.08, 0.28) : rng.range(0.16, 0.42);
      const f = frameAtT(thorn.frames, attachT);
      if (!f) continue;
      const childSide = i === 0 ? -thorn.side : rng.sign();
      const childDir = rng.chance(0.62) ? -1 : 1;
      const childLen = Math.max(
        22,
        thorn.length * (isLance ? rng.range(0.20, 0.40) : rng.range(0.38, 0.68)),
      );
      const childBaseW = Math.max(6.2, thorn.widthFn(attachT) * rng.range(0.68, 0.96));

      pushThornFamily({
        thornSpec: {
          origin: { x: f.x, y: f.y },
          tangent: { x: f.tx, y: f.ty },
          side: childSide,
          direction: childDir,
          length: childLen,
          baseWidth: childBaseW,
          launchAngle: rng.range(0.34, 0.84),
          sweepAngle: rng.range(0.50, 1.18) * cfg.sweepScale,
          bendSign: rng.chance(0.52) ? -1 : 1,
          concavity: cfg.concavityBase + rng.range(-0.14, 0.28),
          asymmetry: rng.range(0.18, 0.38),
          rootBack: 0.48,
          rootSplay: rng.range(1.18, 1.38),
          steps: 18,
        },
        depth: depth + 1,
        maxDepth,
        solids,
        extraCarvings,
        lanceBreaks,
        cfg,
        rng,
        isLance: false,
      });
    }
  }

  return thorn;
}

// Generate Style 4 vector geometry for ONE stroke (before exact symmetry expansion).
function generateStrokeChromeThorns(rawStroke, cfg, globalSeed, strokeIndex) {
  if (!rawStroke?.points || rawStroke.points.length < 2) {
    return { solidRings: [], microGlints: [] };
  }

  const strokeSeed = hashSeed(
    globalSeed,
    strokeIndex * 211 + 17,
    rawStroke.points[0].x,
    rawStroke.points[0].y,
  );
  const rng = createRng(strokeSeed);

  const smoothed = smoothStroke(rawStroke.points, {
    step: 5.5,
    laplacianPasses: 3,
    chaikinIters: 2,
    strength: 0.46,
  });
  if (smoothed.length < 2) return { solidRings: [], microGlints: [] };

  let frames = buildFrames(smoothed);
  const totalLen = frames[frames.length - 1].s;
  if (totalLen < 10) return { solidRings: [], microGlints: [] };

  frames = injectVertebralEnergy(frames, cfg.curvature, strokeSeed, rng);
  const peaks = findCurvaturePeaks(frames, lerp(52, 30, cfg.density), 0.005);

  const solids = [];
  const extraCarvings = [];
  const lanceBreaks = [];
  const microGlints = [];

  // Pre-compute seamless terminal lance root widths matching spine taper!
  const startBaseW = rng.range(8.5, 13.0) * lerp(0.76, 1.24, cfg.thickness);
  const endBaseW = rng.range(9.5, 14.5) * lerp(0.76, 1.24, cfg.thickness);

  // 1) Core muscular sculpted spine ribbon (blending seamlessly into terminal lances!)
  const widthFn = buildSpineWidthProfile(frames, peaks, cfg, strokeSeed, startBaseW, endBaseW);
  const spineRibbon = buildVariableRibbon(frames, widthFn, { sharpEnds: false });
  if (spineRibbon) solids.push(spineRibbon);

  // Build rhythmic station list combining bend peaks + breathing intervals
  const allStations = [];
  for (const pk of peaks) {
    const f = frames[pk.index];
    if (f) allStations.push({ s: f.s, isPeak: true, prefSide: f.k >= 0 ? -1 : 1, frame: f });
  }

  const targetStep = lerp(56, 26, cfg.density);
  let cursor = rng.range(18, Math.min(34, totalLen * 0.25));
  let sideToggle = rng.sign();
  while (cursor < totalLen - 18) {
    if (allStations.every((st) => Math.abs(st.s - cursor) > targetStep * 0.54)) {
      const f = frameAtS(frames, cursor);
      if (f) {
        allStations.push({ s: cursor, isPeak: false, prefSide: sideToggle, frame: f });
        sideToggle = -sideToggle;
      }
    }
    const breathe = rng.chance(0.20) ? rng.range(1.30, 1.72) : rng.range(0.72, 1.22);
    cursor += targetStep * breathe;
  }
  allStations.sort((a, b) => a.s - b.s);

  // 2) Interlocking skeletal arched eye-loops around bends (iconic Image 4 web!)
  const loopChance = 0.42 + cfg.ornaments * 0.42;
  let loopsPlaced = 0;
  const maxLoops = Math.max(2, Math.floor((totalLen / 72) * (0.7 + cfg.ornaments * 0.9)));
  for (let i = 0; i < allStations.length && loopsPlaced < maxLoops; i++) {
    const st = allStations[i];
    if (st.s < 24 || st.s > totalLen - 24) continue;
    if (!st.isPeak && !rng.chance(loopChance * 0.62)) continue;
    if (!rng.chance(loopChance)) continue;

    const span = rng.range(34, 66) * lerp(0.85, 1.18, cfg.thickness);
    const f0 = frameAtS(frames, clamp(st.s - span * 0.5, 6, totalLen - 6));
    const f1 = frameAtS(frames, clamp(st.s + span * 0.5, 6, totalLen - 6));
    if (!f0 || !f1) continue;

    const loopSide = st.prefSide * (rng.chance(0.72) ? 1 : -1);
    const bulge = rng.range(18, 36) * lerp(0.78, 1.25, cfg.curvature) * lerp(0.82, 1.16, cfg.thickness);
    const thick = rng.range(7.2, 13.0) * lerp(0.75, 1.22, cfg.thickness);
    const arch = buildArchLoop(
      { x: f0.x, y: f0.y },
      { x: f1.x, y: f1.y },
      { x: f0.tx, y: f0.ty },
      bulge,
      thick,
      loopSide,
      16,
    );
    if (arch && arch.polygon) {
      solids.push(arch.polygon);
      // Sprout a fierce pointed dorsal spur straight out of the angular arch crest!
      if (rng.chance(0.78)) {
        pushThornFamily({
          thornSpec: {
            origin: arch.apex,
            tangent: arch.apexTangent,
            side: loopSide,
            direction: rng.sign(),
            length: rng.range(32, 78) * cfg.thornScale,
            baseWidth: rng.range(8.5, 14.5) * lerp(0.75, 1.22, cfg.thickness),
            launchAngle: rng.range(0.32, 0.72),
            sweepAngle: rng.range(0.35, 0.85) * cfg.sweepScale,
            bendSign: rng.chance(0.5) ? -1 : 1,
            concavity: cfg.concavityBase + 0.14,
            asymmetry: 0.24,
            rootBack: 0.48,
            rootSplay: 1.18,
            steps: 18,
          },
          depth: 1,
          maxDepth: 1,
          solids,
          extraCarvings,
          lanceBreaks,
          cfg,
          rng,
          isLance: false,
        });
      }
    }
    loopsPlaced++;
  }

  // 3) Tapered sharp chrome eye-slits carved inside thick spine nodes
  for (const st of allStations) {
    if (st.s < 22 || st.s > totalLen - 22) continue;
    if (rng.chance(0.58 + cfg.ornaments * 0.25)) {
      const f = st.frame;
      const localW = widthFn(f.t, f);
      if (localW >= 12.5) {
        extraCarvings.push(
          buildPointedLens(
            { x: f.x, y: f.y },
            { x: f.tx, y: f.ty },
            rng.range(18, 36) * lerp(0.85, 1.22, cfg.thickness),
            localW * rng.range(0.28, 0.42),
            rng.range(-2.2, 2.2),
            9,
          ),
        );
      }
    }
  }

  // 4) Muscular curved scythe-thorns, forked V-claws, and dramatic mid-span sweeping lances
  let lastLongSide = 0;
  let midLancesPlaced = 0;
  const maxMidLances = Math.max(1, Math.min(3, Math.floor(totalLen / 155) + (cfg.ornaments > 0.65 ? 1 : 0)));

  for (let i = 0; i < allStations.length; i++) {
    const st = allStations[i];
    const f = st.frame;
    if ((f.t < 0.08 || f.t > 0.92) && totalLen > 120) continue;

    const side = st.prefSide * (rng.chance(0.75) ? 1 : -1);
    const direction = rng.chance(0.54) ? 1 : -1;
    const isDramaticLance =
      midLancesPlaced < maxMidLances &&
      totalLen > 130 &&
      f.t > 0.16 &&
      f.t < 0.84 &&
      side !== lastLongSide &&
      rng.chance(0.22 + cfg.ornaments * 0.20 + (st.isPeak ? 0.15 : 0));

    if (isDramaticLance) {
      midLancesPlaced++;
      lastLongSide = side;
      const len = rng.range(120, 235) * cfg.lanceScale;
      const baseW = rng.range(11.5, 17.5) * lerp(0.74, 1.22, cfg.thickness);
      pushThornFamily({
        thornSpec: {
          origin: { x: f.x, y: f.y },
          tangent: { x: f.tx, y: f.ty },
          side,
          direction,
          length: len,
          baseWidth: baseW,
          launchAngle: rng.range(0.52, 1.05),
          sweepAngle: rng.range(0.18, 0.56) * cfg.sweepScale,
          bendSign: rng.sign(),
          concavity: lerp(1.22, 1.62, cfg.curvature),
          asymmetry: rng.range(0.10, 0.24),
          rootBack: 0.45,
          rootSplay: rng.range(1.20, 1.38),
          steps: 30,
        },
        depth: 0,
        maxDepth: 1,
        solids,
        extraCarvings,
        lanceBreaks,
        cfg,
        rng,
        isLance: true,
      });
    } else {
      // Bold curving interlocking claws (Image 4's muscular flared thorn crests!)
      const len = rng.range(48, 114) * cfg.thornScale * (st.isPeak ? 1.18 : 0.94);
      const baseW = rng.range(14.0, 24.5) * lerp(0.74, 1.24, cfg.thickness);
      pushThornFamily({
        thornSpec: {
          origin: { x: f.x, y: f.y },
          tangent: { x: f.tx, y: f.ty },
          side,
          direction,
          length: len,
          baseWidth: baseW,
          launchAngle: rng.range(0.38, 0.98),
          sweepAngle: rng.range(0.58, 1.26) * cfg.sweepScale,
          bendSign: rng.chance(0.56) ? -1 : 1, // ferocious recurved sickle hook!
          concavity: cfg.concavityBase + rng.range(-0.18, 0.22),
          asymmetry: rng.range(0.20, 0.38),
          rootBack: 0.48,
          rootSplay: rng.range(1.16, 1.36),
          steps: 22,
        },
        depth: 0,
        maxDepth: cfg.density > 0.28 || cfg.ornaments > 0.42 ? 1 : 0,
        solids,
        extraCarvings,
        lanceBreaks,
        cfg,
        rng,
        isLance: false,
      });
    }

    // Opposite asymmetric counter-claw
    if (rng.chance(0.42 + cfg.density * 0.42)) {
      const oppSide = -side;
      const oppDir = -direction;
      const oppLen = rng.range(28, 68) * cfg.thornScale;
      const oppBaseW = rng.range(9.5, 17.5) * lerp(0.74, 1.22, cfg.thickness);
      pushThornFamily({
        thornSpec: {
          origin: { x: f.x + f.tx * rng.range(-8, 8), y: f.y + f.ty * rng.range(-8, 8) },
          tangent: { x: f.tx, y: f.ty },
          side: oppSide,
          direction: oppDir,
          length: oppLen,
          baseWidth: oppBaseW,
          launchAngle: rng.range(0.32, 0.88),
          sweepAngle: rng.range(0.48, 1.08) * cfg.sweepScale,
          bendSign: rng.chance(0.5) ? -1 : 1,
          concavity: cfg.concavityBase + 0.1,
          asymmetry: rng.range(0.16, 0.34),
          rootBack: 0.44,
          rootSplay: 1.22,
          steps: 18,
        },
        depth: 1,
        maxDepth: 1,
        solids,
        extraCarvings,
        lanceBreaks,
        cfg,
        rng,
        isLance: false,
      });
    }

    // Rare tiny floating chrome needle sliver beside dense bends
    if (st.isPeak && cfg.ornaments > 0.35 && rng.chance(0.28 + cfg.ornaments * 0.24)) {
      const dist = rng.range(30, 52);
      const center = {
        x: f.x + f.nx * (-side) * dist + f.tx * rng.range(-12, 12),
        y: f.y + f.ny * (-side) * dist + f.ty * rng.range(-12, 12),
      };
      const dir = vec.rot({ x: f.tx, y: f.ty }, rng.range(-0.55, 0.55));
      microGlints.push(buildPointedLens(center, dir, rng.range(12, 26), rng.range(2.2, 3.8), 0, 6));
    }
  }

  // 5) SEAMLESS Terminal Remates (ZERO blunt shelf step!)
  // Start: continuous sweeping blade curving cleanly out of fStart + flanking recurve guard-claw
  const fStart = frames[0];
  const startTan = { x: -fStart.tx, y: -fStart.ty };
  const sSide = rng.sign();
  const startLance = buildTerminalLance({
    origin: { x: fStart.x, y: fStart.y },
    tangent: startTan,
    side: sSide,
    length: rng.range(78, 138) * cfg.thornScale,
    baseWidth: startBaseW,
    sweepAngle: rng.range(0.22, 0.55) * cfg.sweepScale,
    bendSign: 1,
    concavity: lerp(1.38, 1.78, cfg.curvature),
    asymmetry: 0.16,
    steps: 26,
  });
  pushThornFamily({
    customThorn: startLance,
    depth: 0,
    maxDepth: 1,
    solids,
    extraCarvings,
    lanceBreaks,
    cfg,
    rng,
    isLance: true,
  });
  // Flanking guard-claw anchored slightly inside the spine near start
  const startGuardPt = frameAtS(frames, Math.min(22, totalLen * 0.12)) || fStart;
  pushThornFamily({
    thornSpec: {
      origin: { x: startGuardPt.x, y: startGuardPt.y },
      tangent: { x: -startGuardPt.tx, y: -startGuardPt.ty },
      side: -sSide,
      direction: 1,
      length: rng.range(48, 86) * cfg.thornScale,
      baseWidth: rng.range(11, 17) * lerp(0.75, 1.2, cfg.thickness),
      launchAngle: rng.range(0.45, 0.88),
      sweepAngle: rng.range(0.48, 0.96) * cfg.sweepScale,
      bendSign: -1,
      concavity: cfg.concavityBase + 0.08,
      asymmetry: 0.26,
      rootBack: 0.45,
      rootSplay: 1.18,
      steps: 20,
    },
    depth: 1,
    maxDepth: 1,
    solids,
    extraCarvings,
    lanceBreaks,
    cfg,
    rng,
    isLance: false,
  });

  // End: signature twin sweeping chrome lances emerging smoothly from fEnd!
  const fEnd = frames[frames.length - 1];
  const endTan = { x: fEnd.tx, y: fEnd.ty };
  const eSide = rng.sign();
  const endLance = buildTerminalLance({
    origin: { x: fEnd.x, y: fEnd.y },
    tangent: endTan,
    side: eSide,
    length: rng.range(148, 265) * cfg.lanceScale,
    baseWidth: endBaseW,
    sweepAngle: rng.range(0.14, 0.44) * cfg.sweepScale,
    bendSign: rng.sign(),
    concavity: lerp(1.24, 1.56, cfg.curvature),
    asymmetry: 0.12,
    steps: 34,
  });
  pushThornFamily({
    customThorn: endLance,
    depth: 0,
    maxDepth: 1,
    solids,
    extraCarvings,
    lanceBreaks,
    cfg,
    rng,
    isLance: true,
  });
  // Twin trailing sweeping leg branching smoothly off lower spine (Image 4 iconic silhouette!)
  if (rng.chance(0.68 + cfg.ornaments * 0.30)) {
    const forkPt = frameAtS(frames, Math.max(8, totalLen - rng.range(38, 72))) || fEnd;
    pushThornFamily({
      thornSpec: {
        origin: { x: forkPt.x, y: forkPt.y },
        tangent: { x: forkPt.tx, y: forkPt.ty },
        side: -eSide,
        direction: 1,
        length: rng.range(110, 200) * cfg.lanceScale,
        baseWidth: rng.range(10.5, 16.0) * lerp(0.76, 1.2, cfg.thickness),
        launchAngle: rng.range(0.32, 0.68),
        sweepAngle: rng.range(0.16, 0.45) * cfg.sweepScale,
        bendSign: -eSide === 1 ? -1 : 1,
        concavity: lerp(1.26, 1.62, cfg.curvature),
        asymmetry: 0.15,
        rootBack: 0.48,
        rootSplay: 1.18,
        steps: 28,
      },
      depth: 0,
      maxDepth: 1,
      solids,
      extraCarvings,
      lanceBreaks,
      cfg,
      rng,
      isLance: true,
    });
  }

  // 6) EXACT BOOLEAN UNION -> seamless muscular liquid-metal silhouette
  const unioned = unionRings(solids, { cleanDist: 0.22 });
  if (!unioned.length) return { solidRings: [], microGlints: [] };

  // 7) Negative miter offset with BOLD rim width so silhouette reads as sculpted WHITE METAL!
  const rawCavity = offsetRings(unioned, -cfg.rimWidth, {
    joinType: 'miter',
    miterLimit: 2.8,
    cleanDist: 0.22,
  });

  // 8) Fracture hollow interior into sharp angular chrome reflection shards!
  const fractureRibs = collectChromeFractures(frames, allStations, cfg, rng);
  const fracturedCavity =
    rawCavity.length && fractureRibs.length
      ? filterByMinArea(differenceRings(rawCavity, fractureRibs, { cleanDist: 0.18 }), 8.0)
      : filterByMinArea(rawCavity, 8.0);

  // Strict inset guard for explicit eye/shard carvings so outer metal wall never ruptures!
  let safeExtraCarvings = [];
  if (extraCarvings.length) {
    const innerSafe = offsetRings(unioned, -Math.max(1.8, cfg.rimWidth * 0.78), {
      joinType: 'miter',
      miterLimit: 2.5,
      cleanDist: 0.18,
    });
    if (innerSafe.length) {
      safeExtraCarvings = filterByMinArea(
        differenceRings(
          unionRings(extraCarvings, { cleanDist: 0.15 }),
          differenceRings(unioned, innerSafe, { cleanDist: 0.15 }),
          { cleanDist: 0.15 },
        ),
        4.5,
      );
    }
  }

  const allCutouts = [...fracturedCavity, ...safeExtraCarvings, ...lanceBreaks];
  let carved = allCutouts.length
    ? differenceRings(unioned, allCutouts, { cleanDist: 0.2 })
    : unioned;

  carved = filterByMinArea(carved, 2.2);

  return { solidRings: carved, microGlints };
}

import { buildOverlapLayer } from './overlap.js';

export function generateChromeThorns({
  strokes = [],
  params = {},
  seed = 104,
  symmetry = 'none',
  overlapMode = 'solid',
  canvasSize = { width: 1200, height: 900 },
}) {
  const cfg = resolveParams(params);
  const center = { x: canvasSize.width * 0.5, y: canvasSize.height * 0.5 };

  const solidGroups = [];
  const glintGroups = [];

  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (!s || !s.points || s.points.length < 2) continue;
    const { solidRings, microGlints } = generateStrokeChromeThorns(s, cfg, seed, i);
    if (solidRings.length) solidGroups.push(solidRings);
    if (microGlints.length) glintGroups.push(microGlints);
  }

  const layers = [];
  if (cfg.glow > 0.04) {
    const gl = buildOverlapLayer({ id: 'chrome-glow', role: 'glow', strokeRingGroups: solidGroups, symmetry, center, overlapMode, smoothOpts: { decimals: 1, sharpCos: 0.78 }, glowStrength: cfg.glow });
    if (gl) layers.push(gl);
  }
  const body = buildOverlapLayer({ id: 'chrome-body', role: 'primary', strokeRingGroups: solidGroups, symmetry, center, overlapMode, smoothOpts: { decimals: 1, sharpCos: 0.78 } });
  if (body) layers.push(body);
  const glints = buildOverlapLayer({ id: 'chrome-glints', role: 'accent', strokeRingGroups: glintGroups, symmetry, center, overlapMode, smoothOpts: { decimals: 1, sharpCos: 0.8 } });
  if (glints) layers.push(glints);

  return {
    styleId: STYLE_CHROME_THORNS_META.id,
    layers,
    glowStrength: cfg.glow,
    stats: {
      strokeCount: strokes.length,
      ringCount: (body ? body.rings.length : 0) + (glints ? glints.rings.length : 0),
    },
  };
}
