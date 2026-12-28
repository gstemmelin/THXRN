// Builds style output layers honoring `overlapMode`:
//   - 'solid' (default): keeps every stroke and symmetry copy as its own `subpaths` entry
//     so overlapping strokes/mirrored halves paint sequentially in the SAME color
//     (zero black checkerboard knockouts, preserving each stroke's genuine interior holes!).
//   - 'cutout': merges all rings into one compound `evenodd` path so overlaps invert to cutouts.
import { transformLayerPaths } from '../geometry.js';
import { ringsToSmoothSvgPath } from '../clipper-adapter.js';

export function buildOverlapLayer({
  id,
  role,
  strokeRingGroups = [],
  symmetry = 'none',
  center = { x: 600, y: 450 },
  overlapMode = 'solid',
  smoothOpts = { decimals: 1, sharpCos: 0.72 },
  glowStrength = undefined,
}) {
  const validGroups = strokeRingGroups.filter((g) => Array.isArray(g) && g.length > 0);
  if (!validGroups.length) return null;

  const perCopyGroups = [];
  for (const g of validGroups) {
    if (!symmetry || symmetry === 'none') {
      perCopyGroups.push(g);
    } else {
      const expanded = transformLayerPaths(g, symmetry, center);
      const copyCount = Math.max(1, Math.round(expanded.length / g.length));
      for (let c = 0; c < copyCount; c++) {
        const slice = expanded.slice(c * g.length, (c + 1) * g.length);
        if (slice.length) perCopyGroups.push(slice);
      }
    }
  }

  const allRings = perCopyGroups.flat();
  if (!allRings.length) return null;

  const d = ringsToSmoothSvgPath(allRings, smoothOpts);
  let subpaths;
  if (overlapMode === 'cutout' || perCopyGroups.length <= 1) {
    subpaths = [{ d, fillRule: 'evenodd' }];
  } else {
    subpaths = perCopyGroups
      .map((grp) => ({ d: ringsToSmoothSvgPath(grp, smoothOpts), fillRule: 'evenodd' }))
      .filter((sp) => sp.d);
  }

  const layer = { id, role, rings: allRings, d, subpaths, fillRule: 'evenodd' };
  if (glowStrength !== undefined) layer.glowStrength = glowStrength;
  return layer;
}
