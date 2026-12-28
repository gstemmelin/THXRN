// 2D vector math, stroke smoothing (Chaikin + Catmull-Rom),
// uniform arc-length resampling, and tangent/normal/curvature frames.

export const vec = {
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, s) => ({ x: a.x * s, y: a.y * s }),
  dot: (a, b) => a.x * b.x + a.y * b.y,
  cross: (a, b) => a.x * b.y - a.y * b.x,
  len: (a) => Math.hypot(a.x, a.y),
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  norm(a) {
    const l = Math.hypot(a.x, a.y);
    return l > 1e-6 ? { x: a.x / l, y: a.y / l } : { x: 1, y: 0 };
  },
  perp: (a) => ({ x: -a.y, y: a.x }),
  lerp: (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }),
  rot: (a, rad) => {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
  },
  angle: (a) => Math.atan2(a.y, a.x),
};

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

// Drop near-duplicate jitter points while keeping endpoints.
export function filterJitter(rawPoints, minDist = 2.8) {
  if (!rawPoints || rawPoints.length < 2) return rawPoints ? rawPoints.slice() : [];
  const out = [{ x: rawPoints[0].x, y: rawPoints[0].y, p: rawPoints[0].p ?? 0.55 }];
  for (let i = 1; i < rawPoints.length - 1; i++) {
    const pt = rawPoints[i];
    if (vec.dist(out[out.length - 1], pt) >= minDist) {
      out.push({ x: pt.x, y: pt.y, p: pt.p ?? 0.55 });
    }
  }
  const last = rawPoints[rawPoints.length - 1];
  if (vec.dist(out[out.length - 1], last) > 0.5) {
    out.push({ x: last.x, y: last.y, p: last.p ?? 0.55 });
  } else {
    out[out.length - 1].p = last.p ?? out[out.length - 1].p;
  }
  return out;
}

// Compute cumulative arc length along a polyline.
export function cumulativeLengths(pts) {
  const lens = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += vec.dist(pts[i - 1], pts[i]);
    lens.push(total);
  }
  return { lens, total };
}

// Resample polyline uniformly by arc length, interpolating stylus pressure `p`.
export function resampleByLength(pts, step = 6) {
  if (pts.length < 2) return pts.slice();
  const { lens, total } = cumulativeLengths(pts);
  if (total < 1e-3) return [pts[0]];

  const count = Math.max(2, Math.round(total / step) + 1);
  const actualStep = total / (count - 1);
  const out = [];
  let seg = 0;

  for (let i = 0; i < count; i++) {
    const target = i === count - 1 ? total : i * actualStep;
    while (seg < lens.length - 2 && lens[seg + 1] < target) seg++;
    const segLen = lens[seg + 1] - lens[seg];
    const t = segLen > 1e-6 ? clamp((target - lens[seg]) / segLen, 0, 1) : 0;
    const a = pts[seg];
    const b = pts[seg + 1];
    out.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      p: (a.p ?? 0.55) + ((b.p ?? 0.55) - (a.p ?? 0.55)) * t,
    });
  }
  return out;
}

// Chaikin corner-cutting keeping exact start/end positions.
export function chaikinSmooth(pts, iterations = 2) {
  let curr = pts;
  for (let it = 0; it < iterations; it++) {
    if (curr.length < 3) break;
    const next = [curr[0]];
    for (let i = 0; i < curr.length - 1; i++) {
      const a = curr[i];
      const b = curr[i + 1];
      const pa = a.p ?? 0.55;
      const pb = b.p ?? 0.55;
      if (i > 0) {
        next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25, p: pa * 0.75 + pb * 0.25 });
      }
      if (i < curr.length - 2) {
        next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75, p: pa * 0.25 + pb * 0.75 });
      }
    }
    next.push(curr[curr.length - 1]);
    curr = next;
  }
  return curr;
}

// Laplacian moving-average smoothing with pinned endpoints (reduces mouse wobble).
export function laplacianSmooth(pts, passes = 3, strength = 0.45) {
  if (pts.length < 3) return pts.slice();
  let curr = pts.map((pt) => ({ ...pt }));
  for (let pass = 0; pass < passes; pass++) {
    const next = curr.map((pt) => ({ ...pt }));
    for (let i = 1; i < curr.length - 1; i++) {
      const prev = curr[i - 1];
      const self = curr[i];
      const after = curr[i + 1];
      next[i].x = lerp(self.x, (prev.x + after.x) * 0.5, strength);
      next[i].y = lerp(self.y, (prev.y + after.y) * 0.5, strength);
      next[i].p = lerp(self.p ?? 0.55, ((prev.p ?? 0.55) + (after.p ?? 0.55)) * 0.5, strength);
    }
    curr = next;
  }
  return curr;
}

// Full smoothing pipeline for a user sketch stroke.
export function smoothStroke(rawPoints, { step = 5, laplacianPasses = 3, chaikinIters = 2, strength = 0.48 } = {}) {
  const clean = filterJitter(rawPoints, 2.5);
  if (clean.length < 2) return clean;
  // Slightly expand very short 2-point lines so they resample smoothly
  const resampled0 = resampleByLength(clean, Math.max(4, step * 1.4));
  const relaxed = resampled0.length >= 5 ? laplacianSmooth(resampled0, laplacianPasses, strength) : resampled0;
  const curved = relaxed.length >= 3 ? chaikinSmooth(relaxed, chaikinIters) : relaxed;
  return resampleByLength(curved, step);
}

// Evaluate a cubic Bezier curve at t in [0, 1].
export function evalCubic(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const u2 = u * u;
  const t2 = t * t;
  return {
    x: u2 * u * p0.x + 3 * u2 * t * p1.x + 3 * u * t2 * p2.x + t2 * t * p3.x,
    y: u2 * u * p0.y + 3 * u2 * t * p1.y + 3 * u * t2 * p2.y + t2 * t * p3.y,
  };
}

export function sampleCubic(p0, p1, p2, p3, steps = 24) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    out.push(evalCubic(p0, p1, p2, p3, i / steps));
  }
  return out;
}

// Evaluate quadratic Bezier at t.
export function evalQuad(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

export function sampleQuad(p0, p1, p2, steps = 20) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    out.push(evalQuad(p0, p1, p2, i / steps));
  }
  return out;
}

// Build rich frame array (position, arc length s, t in [0..1], unit tangent T, normal N, signed curvature k, pressure p).
export function buildFrames(pts) {
  const n = pts.length;
  if (n === 0) return [];
  if (n === 1) {
    return [{ x: pts[0].x, y: pts[0].y, s: 0, t: 0, tx: 1, ty: 0, nx: 0, ny: 1, k: 0, p: pts[0].p ?? 0.55 }];
  }
  const { lens, total } = cumulativeLengths(pts);
  const frames = [];

  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const tan = vec.norm({ x: b.x - a.x, y: b.y - a.y });
    const norm = { x: -tan.y, y: tan.x };

    // Wider window for stable curvature estimate
    const w = Math.min(4, Math.max(1, Math.floor(n / 10)));
    const pPrev = pts[Math.max(0, i - w)];
    const pCurr = pts[i];
    const pNext = pts[Math.min(n - 1, i + w)];
    const d1 = vec.sub(pCurr, pPrev);
    const d2 = vec.sub(pNext, pCurr);
    const l1 = vec.len(d1);
    const l2 = vec.len(d2);
    let k = 0;
    if (l1 > 1e-3 && l2 > 1e-3) {
      const ang = Math.atan2(vec.cross(d1, d2), vec.dot(d1, d2));
      k = ang / ((l1 + l2) * 0.5);
    }

    frames.push({
      x: pCurr.x,
      y: pCurr.y,
      s: lens[i],
      t: total > 1e-4 ? lens[i] / total : 0,
      tx: tan.x,
      ty: tan.y,
      nx: norm.x,
      ny: norm.y,
      k,
      p: pCurr.p ?? 0.55,
    });
  }

  // Smooth curvature lightly
  const smoothedK = frames.map((_, i) => {
    let sum = 0;
    let cnt = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) {
      sum += frames[j].k;
      cnt++;
    }
    return sum / cnt;
  });
  for (let i = 0; i < n; i++) frames[i].k = smoothedK[i];

  return frames;
}

// Interpolate a frame cleanly at normalized t in [0, 1] or arc length s.
export function frameAtT(frames, t) {
  if (!frames.length) return null;
  if (frames.length === 1) return frames[0];
  const ct = clamp(t, 0, 1);
  // Binary search on frames[i].t
  let lo = 0;
  let hi = frames.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= ct) lo = mid;
    else hi = mid;
  }
  const f0 = frames[lo];
  const f1 = frames[hi];
  const span = f1.t - f0.t;
  const u = span > 1e-6 ? clamp((ct - f0.t) / span, 0, 1) : 0;
  const tan = vec.norm({ x: lerp(f0.tx, f1.tx, u), y: lerp(f0.ty, f1.ty, u) });
  return {
    x: lerp(f0.x, f1.x, u),
    y: lerp(f0.y, f1.y, u),
    s: lerp(f0.s, f1.s, u),
    t: ct,
    tx: tan.x,
    ty: tan.y,
    nx: -tan.y,
    ny: tan.x,
    k: lerp(f0.k, f1.k, u),
    p: lerp(f0.p, f1.p, u),
  };
}

export function frameAtS(frames, s) {
  if (!frames.length) return null;
  const total = frames[frames.length - 1].s;
  return frameAtT(frames, total > 1e-5 ? s / total : 0);
}

// Find local bend peaks (high |curvature|) with minimum arc-length spacing.
export function findCurvaturePeaks(frames, minSpacingPx = 38, threshold = 0.008) {
  const candidates = [];
  for (let i = 2; i < frames.length - 2; i++) {
    const ak = Math.abs(frames[i].k);
    if (ak < threshold) continue;
    if (ak >= Math.abs(frames[i - 1].k) && ak >= Math.abs(frames[i + 1].k)) {
      candidates.push({ index: i, s: frames[i].s, t: frames[i].t, k: frames[i].k, mag: ak });
    }
  }
  candidates.sort((a, b) => b.mag - a.mag);
  const picked = [];
  for (const c of candidates) {
    if (picked.every((p) => Math.abs(p.s - c.s) >= minSpacingPx)) {
      picked.push(c);
    }
  }
  picked.sort((a, b) => a.s - b.s);
  return picked;
}

// Compute tight axis-aligned bounding box of polygons or points.
export function boundsOfPoints(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}
