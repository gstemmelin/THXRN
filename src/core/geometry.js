// Shared procedural geometry primitives:
// - Variable-width tapered ribbons (with optional concave sculpting)
// - Tangent-rooted concave thorns / scythes / sweeping needle blades
// - Pinched diamond / lens eye cutouts for gothic-skeletal voids
// - Slanted fracture cuts (chrome reflection rib slicers)
// - Symmetry expander (none, vertical, horizontal, radial)

import { buildFrames, clamp, lerp, sampleCubic, vec } from './math.js';

// Build a closed variable-width polygon along a centerline polyline.
// widthFn(t, frame) returns full width at t in [0, 1].
// offsetFn(t, frame) optionally shifts centerline along normal.
export function buildVariableRibbon(pts, widthFn, { offsetFn = null, sharpEnds = true } = {}) {
  if (!pts || pts.length < 2) return null;
  const frames = buildFrames(pts);
  const left = [];
  const right = [];

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const shift = offsetFn ? offsetFn(f.t, f) : 0;
    const cx = f.x + f.nx * shift;
    const cy = f.y + f.ny * shift;
    const hw = Math.max(0, widthFn(f.t, f) * 0.5);
    if (sharpEnds && (i === 0 || i === frames.length - 1) && hw < 0.35) {
      left.push({ x: cx, y: cy });
      right.push({ x: cx, y: cy });
    } else {
      left.push({ x: cx + f.nx * hw, y: cy + f.ny * hw });
      right.push({ x: cx - f.nx * hw, y: cy - f.ny * hw });
    }
  }

  const ring = [];
  for (let i = 0; i < left.length; i++) ring.push(left[i]);
  for (let i = right.length - 1; i >= 0; i--) {
    const p = right[i];
    const prev = ring[ring.length - 1];
    if (!prev || vec.dist(prev, p) > 0.12) ring.push(p);
  }
  return ring.length >= 3 ? ring : null;
}

// Build a tangent-rooted concave thorn / sweeping needle blade.
// Returns { polygon, spinePts, frames, widthFn, tip } so secondary counter-barbs
// and interior chrome carvings can attach directly to the exact thorn curve!
export function buildConcaveThorn({
  origin,
  tangent,
  side = 1,            // +1 or -1 relative to tangent's left normal
  direction = 1,       // +1 grows forward along tangent, -1 sweeps backward
  length = 80,
  baseWidth = 14,
  launchAngle = 0.58,  // rad from spine direction (acute: 0.25..1.05)
  sweepAngle = 0.65,   // how sharply the blade curves as it extends
  bendSign = 1,        // +1 curves further away, -1 hooks back inward (sickle/claw)
  concavity = 2.05,    // >1 gives inward-curving razor flanks (1.5..2.9)
  asymmetry = 0.22,    // shifts leading vs trailing edge width for fierce shark-fin feel
  rootBack = 0.35,     // embeds root slightly back into spine for seamless union
  tipSharpness = 0.0,  // exact needle tip
  steps = 22,
  rootSplay = 1.32,    // extra root flare right where blade fuses into spine
}) {
  const T = vec.norm(vec.mul(tangent, direction));
  const N = { x: -T.y * side, y: T.x * side }; // outward normal pointing toward chosen side

  // Embed base slightly inside the parent spine so boolean union leaves zero gaps
  const p0 = {
    x: origin.x - T.x * baseWidth * rootBack,
    y: origin.y - T.y * baseWidth * rootBack,
  };

  // Control 1 stays almost tangent to parent spine — CRITICAL so branches grow organically!
  const c1Dir = vec.norm(vec.add(vec.mul(T, Math.cos(launchAngle * 0.32)), vec.mul(N, Math.sin(launchAngle * 0.32))));
  const p1 = vec.add(p0, vec.mul(c1Dir, length * 0.34));

  // Control 2 turns out by launchAngle + partial sweep
  const a2 = launchAngle + sweepAngle * 0.42 * bendSign;
  const c2Dir = vec.norm(vec.add(vec.mul(T, Math.cos(a2)), vec.mul(N, Math.sin(a2))));
  const p2 = vec.add(p0, vec.mul(c2Dir, length * 0.72));

  // Tip direction curves fully
  const aTip = launchAngle + sweepAngle * 0.85 * bendSign;
  const tipDir = vec.norm(vec.add(vec.mul(T, Math.cos(aTip)), vec.mul(N, Math.sin(aTip))));
  const tip = vec.add(
    vec.add(p0, vec.mul(c2Dir, length * 0.56)),
    vec.mul(tipDir, length * 0.48),
  );

  // Sample centerline spine
  const spinePts = sampleCubic(p0, p1, p2, tip, steps);
  const frames = buildFrames(spinePts);

  // Asymmetric concave flanks: outer edge swells more cleanly, inner concave bite is tighter
  const outerSideBias = 1 + asymmetry;
  const innerSideBias = Math.max(0.55, 1 - asymmetry * 0.85);

  const widthFn = (t) => {
    // Dramatic concave taper + sharp filleted flare in first 16%
    const flare = 1 + (rootSplay - 1) * Math.pow(Math.max(0, 1 - t / 0.24), 2.1);
    const body = Math.pow(Math.max(0, 1 - t), concavity);
    return Math.max(tipSharpness, baseWidth * body * flare);
  };

  const left = [];
  const right = [];
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const w = widthFn(f.t);
    const hwOuter = w * 0.5 * outerSideBias;
    const hwInner = w * 0.5 * innerSideBias;
    // Outward flank aligns with `side`
    const oScale = side >= 0 ? hwOuter : hwInner;
    const iScale = side >= 0 ? hwInner : hwOuter;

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

  return { polygon, spinePts, frames, widthFn, tip, side, baseWidth, length };
}

// Build a sharp pointed lens / diamond eye void aligned to a local tangent frame.
// Used for skeletal joint loops and pinched chrome cavities.
export function buildPointedLens(center, tangent, length, width, archBend = 0, steps = 10) {
  const T = vec.norm(tangent);
  const N = vec.perp(T);
  const hl = length * 0.5;
  const hw = width * 0.5;

  const start = vec.sub(center, vec.mul(T, hl));
  const end = vec.add(center, vec.mul(T, hl));
  const upper = [];
  const lower = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const s = Math.sin(u * Math.PI);
    // Sharp pointed cusps at u=0 and u=1 (pow > 1 pinches tip!)
    const prof = Math.pow(s, 1.38);
    const arc = Math.sin(u * Math.PI) * archBend;
    const bx = lerp(start.x, end.x, u) + N.x * arc;
    const by = lerp(start.y, end.y, u) + N.y * arc;
    upper.push({ x: bx + N.x * hw * prof, y: by + N.y * hw * prof });
    if (i > 0 && i < steps) {
      lower.push({ x: bx - N.x * hw * prof, y: by - N.y * hw * prof });
    }
  }
  return [...upper, ...lower.reverse()];
}

// Build a thin slanted razor bar / shard slicer to fracture hollow metallic cavities.
export function buildRazorCut(center, direction, length, thickness) {
  const D = vec.norm(direction);
  const N = vec.perp(D);
  const hl = length * 0.5;
  const ht = thickness * 0.5;
  // Slightly tapered sharp wedge ends
  return [
    { x: center.x - D.x * hl, y: center.y - D.y * hl },
    { x: center.x + N.x * ht, y: center.y + N.y * ht },
    { x: center.x + D.x * hl, y: center.y + D.y * hl },
    { x: center.x - N.x * ht, y: center.y - N.y * ht },
  ];
}

// Build a sleek slanted parallelogram slit (for chrome grazing-light dashes along long needles).
export function buildSlantBar(center, tangent, length, width, skew = 0.25) {
  const T = vec.norm(tangent);
  const N = vec.perp(T);
  const hl = length * 0.5;
  const hw = width * 0.5;
  const sk = hw * skew;
  return [
    { x: center.x - T.x * (hl + sk) + N.x * hw, y: center.y - T.y * (hl + sk) + N.y * hw },
    { x: center.x + T.x * (hl - sk) + N.x * hw, y: center.y + T.y * (hl - sk) + N.y * hw },
    { x: center.x + T.x * (hl + sk) - N.x * hw, y: center.y + T.y * (hl + sk) - N.y * hw },
    { x: center.x - T.x * (hl - sk) - N.x * hw, y: center.y - T.y * (hl - sk) - N.y * hw },
  ];
}

// Build a sharp angular gothic arch rib / skeletal eye-loop that forks from a spine bend
// and rejoins tightly with a pointed dorsal crest (zero rounded bubble look!).
export function buildArchLoop(startPt, endPt, startTan, bulge, thickness, side = 1, steps = 16) {
  const span = vec.sub(endPt, startPt);
  const spanLen = Math.max(8, vec.len(span));
  const dir = vec.norm(span);
  const norm = { x: -dir.y * side, y: dir.x * side };
  const T = vec.norm(startTan);

  // Pull tangent sharply outward through a pointed triangular-curved crest!
  const mid = vec.add(vec.lerp(startPt, endPt, 0.5), vec.mul(norm, bulge * 1.12));
  const c1 = vec.add(vec.add(startPt, vec.mul(T, spanLen * 0.24)), vec.mul(norm, bulge * 0.52));
  const c2 = vec.add(vec.sub(endPt, vec.mul(dir, spanLen * 0.24)), vec.mul(norm, bulge * 0.58));

  const firstHalf = sampleCubic(startPt, c1, vec.lerp(c1, mid, 0.72), mid, Math.max(6, Math.floor(steps / 2)));
  const secondHalf = sampleCubic(mid, vec.lerp(mid, c2, 0.28), c2, endPt, Math.max(6, Math.floor(steps / 2)));
  const curvePts = [...firstHalf, ...secondHalf.slice(1)];

  const ribbon = buildVariableRibbon(
    curvePts,
    (t) => {
      // Sharp diamond-like swell peaking near the pointed apex (t=0.5), pinched thin at roots!
      const tri = 1 - Math.abs(t * 2 - 1);
      return Math.max(1.4, thickness * (0.28 + 0.96 * Math.pow(tri, 0.85)));
    },
    { sharpEnds: false },
  );

  // Return ribbon + apex frame so caller can sprout a fierce dorsal spur right off the knee!
  const apexTan = vec.norm(vec.sub(endPt, startPt));
  return {
    polygon: ribbon,
    apex: mid,
    apexTangent: apexTan,
    apexNormal: norm,
  };
}

// Expand a base polyline stroke into symmetrical copies according to canvas symmetry mode.
// mode: 'none' | 'vertical' | 'horizontal' | 'radial-4' | 'radial-6' | 'radial-8'
export function expandSymmetryStroke(stroke, mode, center) {
  const cx = center.x;
  const cy = center.y;
  const pts = stroke.points;

  const mirrorV = (arr) => arr.map((p) => ({ x: 2 * cx - p.x, y: p.y, p: p.p }));
  const mirrorH = (arr) => arr.map((p) => ({ x: p.x, y: 2 * cy - p.y, p: p.p }));
  const rotate = (arr, rad) => {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return arr.map((p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c, p: p.p };
    });
  };

  if (!mode || mode === 'none') return [{ points: pts, flipSign: 1, copyIdx: 0 }];
  if (mode === 'vertical') {
    return [
      { points: pts, flipSign: 1, copyIdx: 0 },
      { points: mirrorV(pts), flipSign: -1, copyIdx: 1 },
    ];
  }
  if (mode === 'horizontal') {
    return [
      { points: pts, flipSign: 1, copyIdx: 0 },
      { points: mirrorH(pts), flipSign: -1, copyIdx: 1 },
    ];
  }
  if (mode.startsWith('radial-')) {
    const n = Math.max(2, parseInt(mode.split('-')[1], 10) || 4);
    const copies = [];
    for (let i = 0; i < n; i++) {
      copies.push({ points: rotate(pts, (i * Math.PI * 2) / n), flipSign: 1, copyIdx: i });
    }
    return copies;
  }
  if (mode === 'quad') {
    return [
      { points: pts, flipSign: 1, copyIdx: 0 },
      { points: mirrorV(pts), flipSign: -1, copyIdx: 1 },
      { points: mirrorH(pts), flipSign: -1, copyIdx: 2 },
      { points: mirrorH(mirrorV(pts)), flipSign: 1, copyIdx: 3 },
    ];
  }
  return [{ points: pts, flipSign: 1, copyIdx: 0 }];
}

// Signed polygon area (positive = CCW in math coords).
export function polygonArea(ring) {
  let sum = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum * 0.5;
}

export function ensureOrientation(ring, ccw = true) {
  if (!ring || ring.length < 3) return ring;
  const area = polygonArea(ring);
  if ((ccw && area < 0) || (!ccw && area > 0)) return ring.slice().reverse();
  return ring;
}

// Mirror a compound polygon (or ring) around vertical/horizontal/radial axes
// so mirrored symmetry is PERFECTLY identical (pixel-for-pixel crisp!).
export function transformRing(ring, fn) {
  return ring.map((pt) => fn(pt));
}

export function transformLayerPaths(rings, mode, center) {
  const cx = center.x;
  const cy = center.y;
  if (!mode || mode === 'none') return rings;

  const mirrorV = (p) => ({ x: 2 * cx - p.x, y: p.y });
  const mirrorH = (p) => ({ x: p.x, y: 2 * cy - p.y });
  const rotFn = (rad) => {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return (p) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
    };
  };

  let fns = [(p) => p];
  if (mode === 'vertical') fns = [(p) => p, mirrorV];
  else if (mode === 'horizontal') fns = [(p) => p, mirrorH];
  else if (mode === 'quad') fns = [(p) => p, mirrorV, mirrorH, (p) => mirrorH(mirrorV(p))];
  else if (mode.startsWith('radial-')) {
    const n = Math.max(2, parseInt(mode.split('-')[1], 10) || 4);
    fns = Array.from({ length: n }, (_, i) => rotFn((i * Math.PI * 2) / n));
  }

  const out = [];
  for (const fn of fns) {
    for (const ring of rings) {
      out.push(ring.map(fn));
    }
  }
  return out;
}

export function clampParam(v, fallback = 50) {
  return typeof v === 'number' && isFinite(v) ? clamp(v, 0, 100) : fallback;
}

// Build a concave 4-point Y2K sparkle star (supports asymmetrical horizontal/vertical rays).
export function buildSparkle4(center, {
  rx = 16,
  ry = 22,
  waist = 0.16,
  rotation = 0,
  stepsPerSide = 5,
} = {}) {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const rot = (x, y) => ({ x: center.x + x * cos - y * sin, y: center.y + x * sin + y * cos });

  // 4 cardinal tips (right, bottom, left, top)
  const tips = [
    { x: rx, y: 0 },
    { x: 0, y: ry },
    { x: -rx, y: 0 },
    { x: 0, y: -ry },
  ];
  // 4 concave waist anchors pulled toward origin
  const waists = [
    { x: rx * waist, y: ry * waist },
    { x: -rx * waist, y: ry * waist },
    { x: -rx * waist, y: -ry * waist },
    { x: rx * waist, y: -ry * waist },
  ];

  const ring = [];
  for (let i = 0; i < 4; i++) {
    const a = tips[i];
    const c = waists[i];
    const b = tips[(i + 1) % 4];
    for (let s = 0; s < stepsPerSide; s++) {
      const t = s / stepsPerSide;
      const u = 1 - t;
      const px = u * u * a.x + 2 * u * t * c.x + t * t * b.x;
      const py = u * u * a.y + 2 * u * t * c.y + t * t * b.y;
      ring.push(rot(px, py));
    }
  }
  return ring;
}

// Build a crescent moon / sickle arc polygon tapering cleanly to both needle tips.
export function buildCrescent(center, radius, angleStart, angleSpan, maxThick, steps = 18) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = angleStart + (i / steps) * angleSpan;
    pts.push({ x: center.x + Math.cos(a) * radius, y: center.y + Math.sin(a) * radius });
  }
  return buildVariableRibbon(pts, (t) => Math.max(0, maxThick * Math.pow(Math.sin(t * Math.PI), 0.78)), { sharpEnds: true });
}

// Build an organic irregular blob / kidney perforation aligned to tangent direction.
export function buildOrganicBlob(center, tangent, rx, ry, seed = 0, {
  kidney = 0.0,
  wobble = 0.22,
  steps = 18,
} = {}) {
  const T = vec.norm(tangent);
  const N = vec.perp(T);
  const ring = [];
  const p1 = ((seed * 1.37) % 6.283);
  const p2 = ((seed * 2.91) % 6.283);
  const p3 = ((seed * 4.13) % 6.283);

  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const mod =
      1 +
      wobble * 0.55 * Math.sin(a * 2 + p1) +
      wobble * 0.35 * Math.sin(a * 3 + p2) +
      wobble * 0.20 * Math.cos(a * 5 + p3);
    // Optional kidney indentation on one side
    const indent = kidney * Math.max(0, Math.sin(a)) * 0.48;
    const lx = Math.cos(a) * rx * mod;
    const ly = Math.sin(a) * ry * (mod - indent);
    ring.push({
      x: center.x + T.x * lx + N.x * ly,
      y: center.y + T.y * lx + N.y * ly,
    });
  }
  return ring;
}

// Sample a smooth tangent-starting C-spiral / volute curve (for Gothic Filigree scrollwork).
export function sampleSpiralCurve({
  origin,
  tangent,
  side = 1,
  direction = 1,
  length = 72,
  totalTurn = 2.8,   // radians curled toward the spiral eye (2.2 .. 6.2)
  tighten = 0.72,    // >0 makes radius shrink into an elegant tightening scroll
  steps = 26,
}) {
  let heading = Math.atan2(tangent.y * direction, tangent.x * direction);
  const pts = [{ x: origin.x, y: origin.y }];
  let x = origin.x;
  let y = origin.y;
  let stepLen = (length / steps) * 1.32;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    // Curvature starts gently tangent and accelerates into tight classic scroll eye!
    const dTheta = (totalTurn / steps) * lerp(0.32, 1.85, Math.pow(t, 1.05 + tighten * 0.45)) * side;
    heading += dTheta;
    const ds = stepLen * lerp(1.18, 0.54, Math.pow(t, 0.9));
    x += Math.cos(heading) * ds;
    y += Math.sin(heading) * ds;
    pts.push({ x, y });
  }
  return pts;
}

// Build a graceful elongated gothic diamond/mandorla gem ring.
export function buildMandorlaGem(center, tangent, rx, ry, steps = 16) {
  const T = vec.norm(tangent);
  const N = vec.perp(T);
  const ring = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const sx = Math.cos(a);
    const sy = Math.sin(a);
    // Pointed top/bottom oval gem shape
    const lx = Math.sign(sx) * Math.pow(Math.abs(sx), 1.15) * rx;
    const ly = sy * ry;
    ring.push({ x: center.x + T.x * lx + N.x * ly, y: center.y + T.y * lx + N.y * ly });
  }
  return ring;
}
