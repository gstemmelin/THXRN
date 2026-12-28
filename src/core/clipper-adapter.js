// Isomorphic wrapper over ClipperLib (exact integer polygon booleans & offsetting).
// Uses window.ClipperLib in Electron/Browser, and loads src/vendor/clipper.js in Node.js.

const SCALE = 100; // 0.01px integer resolution (safe within JS 53-bit ints up to ±4e13 px)

let _ClipperLib = typeof globalThis !== 'undefined' && globalThis.ClipperLib ? globalThis.ClipperLib : null;

export function getClipper() {
  if (_ClipperLib) return _ClipperLib;
  if (typeof globalThis !== 'undefined' && globalThis.ClipperLib) {
    _ClipperLib = globalThis.ClipperLib;
    return _ClipperLib;
  }
  throw new Error('ClipperLib not initialized. Load src/vendor/clipper.js or call setClipperLib().');
}

export function setClipperLib(lib) {
  _ClipperLib = lib;
}

export function ringToClipper(ring) {
  const out = new Array(ring.length);
  for (let i = 0; i < ring.length; i++) {
    out[i] = { X: Math.round(ring[i].x * SCALE), Y: Math.round(ring[i].y * SCALE) };
  }
  return out;
}

export function clipperToRing(path) {
  const out = new Array(path.length);
  for (let i = 0; i < path.length; i++) {
    out[i] = { x: path[i].X / SCALE, y: path[i].Y / SCALE };
  }
  return out;
}

// Compute exact boolean union of an array of polygon rings.
// Returns flat array of rings (outer + holes oriented appropriately for EvenOdd).
export function unionRings(rings, { cleanDist = 0.25 } = {}) {
  const CL = getClipper();
  if (!rings || rings.length === 0) return [];
  const valid = rings.filter((r) => r && r.length >= 3).map(ringToClipper);
  if (!valid.length) return [];

  const cleaned = CL.Clipper.SimplifyPolygons(valid, CL.PolyFillType.pftNonZero);
  const c = new CL.Clipper();
  c.AddPaths(cleaned, CL.PolyType.ptSubject, true);
  const sol = new CL.Paths();
  c.Execute(CL.ClipType.ctUnion, sol, CL.PolyFillType.pftNonZero, CL.PolyFillType.pftNonZero);
  const finalPaths = cleanDist > 0 ? CL.Clipper.CleanPolygons(sol, cleanDist * SCALE) : sol;
  return finalPaths.filter((p) => p.length >= 3).map(clipperToRing);
}

// Compute exact boolean difference: subjectRings \ clipRings.
// Note: subjectRings and clipRings are treated with EvenOdd (so holes in subject stay holes!).
export function differenceRings(subjectRings, clipRings, { cleanDist = 0.2 } = {}) {
  const CL = getClipper();
  if (!subjectRings || subjectRings.length === 0) return [];
  if (!clipRings || clipRings.length === 0) return subjectRings;

  const subj = subjectRings.filter((r) => r && r.length >= 3).map(ringToClipper);
  const clip = clipRings.filter((r) => r && r.length >= 3).map(ringToClipper);
  if (!subj.length) return [];
  if (!clip.length) return subjectRings;

  const c = new CL.Clipper();
  c.AddPaths(subj, CL.PolyType.ptSubject, true);
  c.AddPaths(clip, CL.PolyType.ptClip, true);
  const sol = new CL.Paths();
  c.Execute(CL.ClipType.ctDifference, sol, CL.PolyFillType.pftEvenOdd, CL.PolyFillType.pftNonZero);
  const finalPaths = cleanDist > 0 ? CL.Clipper.CleanPolygons(sol, cleanDist * SCALE) : sol;
  return finalPaths.filter((p) => p.length >= 3).map(clipperToRing);
}

// Intersect subjectRings with clipRings (subject uses EvenOdd, clip uses NonZero).
export function intersectRings(subjectRings, clipRings, { cleanDist = 0.2 } = {}) {
  const CL = getClipper();
  if (!subjectRings?.length || !clipRings?.length) return [];
  const subj = subjectRings.filter((r) => r && r.length >= 3).map(ringToClipper);
  const clip = clipRings.filter((r) => r && r.length >= 3).map(ringToClipper);
  const c = new CL.Clipper();
  c.AddPaths(subj, CL.PolyType.ptSubject, true);
  c.AddPaths(clip, CL.PolyType.ptClip, true);
  const sol = new CL.Paths();
  c.Execute(CL.ClipType.ctIntersection, sol, CL.PolyFillType.pftEvenOdd, CL.PolyFillType.pftNonZero);
  const finalPaths = cleanDist > 0 ? CL.Clipper.CleanPolygons(sol, cleanDist * SCALE) : sol;
  return finalPaths.filter((p) => p.length >= 3).map(clipperToRing);
}

// Exact polygon offset (negative delta = inset cavity strictly inside the silhouette!).
// joinType: 'miter' | 'round' | 'square' — 'miter' preserves razor-sharp Style 4 thorns!
export function offsetRings(rings, deltaPx, { joinType = 'miter', miterLimit = 3.2, cleanDist = 0.25 } = {}) {
  const CL = getClipper();
  if (!rings || rings.length === 0) return [];
  const input = rings.filter((r) => r && r.length >= 3).map(ringToClipper);
  if (!input.length) return [];

  const jt =
    joinType === 'round'
      ? CL.JoinType.jtRound
      : joinType === 'square'
        ? CL.JoinType.jtSquare
        : CL.JoinType.jtMiter;

  const co = new CL.ClipperOffset(miterLimit, 0.25 * SCALE);
  co.AddPaths(input, jt, CL.EndType.etClosedPolygon);
  const sol = new CL.Paths();
  co.Execute(sol, deltaPx * SCALE);
  const finalPaths = cleanDist > 0 ? CL.Clipper.CleanPolygons(sol, cleanDist * SCALE) : sol;
  return finalPaths.filter((p) => p.length >= 3).map(clipperToRing);
}

// Remove tiny degenerate dust polygons created by sharp miter intersections.
export function filterByMinArea(rings, minAbsAreaPx2 = 2.0) {
  const CL = getClipper();
  return rings.filter((r) => {
    if (!r || r.length < 3) return false;
    const cp = ringToClipper(r);
    const area = Math.abs(CL.Clipper.Area(cp)) / (SCALE * SCALE);
    return area >= minAbsAreaPx2;
  });
}

// Convert array of rings into one compact SVG compound path string (`fill-rule="evenodd"`).
// Optionally rounds to `decimals` for tiny crisp SVGs.
export function ringsToSvgPath(rings, decimals = 1) {
  if (!rings || rings.length === 0) return '';
  const f = (v) => {
    const r = Number(v.toFixed(decimals));
    return Object.is(r, -0) ? 0 : r;
  };
  let d = '';
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (!r || r.length < 3) continue;
    d += `M${f(r[0].x)} ${f(r[0].y)}`;
    for (let j = 1; j < r.length; j++) {
      d += `L${f(r[j].x)} ${f(r[j].y)}`;
    }
    d += 'Z';
  }
  return d;
}

// Convert array of rings into smooth quadratic midpoint SVG path for ultra-organic curves
// (keeps razor corners where angle is sharp!).
export function ringsToSmoothSvgPath(rings, { decimals = 1, sharpCos = 0.72 } = {}) {
  if (!rings || rings.length === 0) return '';
  const f = (v) => {
    const r = Number(v.toFixed(decimals));
    return Object.is(r, -0) ? 0 : r;
  };
  let d = '';
  for (const r of rings) {
    const n = r.length;
    if (n < 3) continue;
    d += `M${f(r[0].x)} ${f(r[0].y)}`;
    for (let i = 1; i < n; i++) {
      const prev = r[i - 1];
      const curr = r[i];
      const next = r[(i + 1) % n];
      const dx1 = curr.x - prev.x, dy1 = curr.y - prev.y;
      const dx2 = next.x - curr.x, dy2 = next.y - curr.y;
      const l1 = Math.hypot(dx1, dy1);
      const l2 = Math.hypot(dx2, dy2);
      if (l1 > 0.6 && l2 > 0.6 && l1 < 22 && l2 < 22) {
        const cos = (dx1 * dx2 + dy1 * dy2) / (l1 * l2);
        if (cos > sharpCos) {
          // Gentle curve -> quadratic through corner toward midpoint
          const mx = (curr.x + next.x) * 0.5;
          const my = (curr.y + next.y) * 0.5;
          d += `Q${f(curr.x)} ${f(curr.y)} ${f(mx)} ${f(my)}`;
          continue;
        }
      }
      d += `L${f(curr.x)} ${f(curr.y)}`;
    }
    d += 'Z';
  }
  return d;
}
