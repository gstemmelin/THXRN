// Single-source SVG serializer & high-DPI PNG exporter.
// Supports multi-layer Photoshop-style stacks: per-layer transform (translate/rotate/scale/flip),
// per-layer line color, opacity, blend mode, stencil B/N clean override, and transparency.

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isLightColor(hex) {
  const clean = (hex || '#000000').replace('#', '');
  if (clean.length !== 6 && clean.length !== 3) return false;
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}

const CANVAS_TO_CSS_BLEND = {
  'source-over': 'normal',
  multiply: 'multiply',
  screen: 'screen',
  overlay: 'overlay',
  lighten: 'lighten',
  darken: 'darken',
  difference: 'difference',
};

export function resolvePalette(colorMode, customBg = '#000000', customFg = '#f6f8fb') {
  if (colorMode === 'stencil' || colorMode === 'inverted') {
    return { bg: '#ffffff', fg: '#000000', isStencil: true, isLightBg: true };
  }
  if (colorMode === 'custom') {
    return {
      bg: customBg || '#000000',
      fg: customFg || '#f6f8fb',
      isStencil: false,
      isLightBg: isLightColor(customBg || '#000000'),
    };
  }
  return { bg: '#000000', fg: '#f6f8fb', isStencil: false, isLightBg: false };
}

export function isIdentityTransform(tr) {
  if (!tr) return true;
  return (
    Math.abs(tr.tx || 0) < 0.01 &&
    Math.abs(tr.ty || 0) < 0.01 &&
    Math.abs((tr.scaleX ?? 1) - 1) < 0.001 &&
    Math.abs((tr.scaleY ?? 1) - 1) < 0.001 &&
    Math.abs(tr.rotation || 0) < 0.01 &&
    !tr.flipX &&
    !tr.flipY
  );
}

export function buildSvgTransformAttr(tr, pivot) {
  if (isIdentityTransform(tr) || !pivot) return '';
  const px = pivot.x;
  const py = pivot.y;
  const sx = (tr.scaleX ?? 1) * (tr.flipX ? -1 : 1);
  const sy = (tr.scaleY ?? 1) * (tr.flipY ? -1 : 1);
  const tx = Number((px + (tr.tx || 0)).toFixed(2));
  const ty = Number((py + (tr.ty || 0)).toFixed(2));
  const rot = Number((tr.rotation || 0).toFixed(2));
  return ` transform="translate(${tx} ${ty}) rotate(${rot}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${(-px).toFixed(2)} ${(-py).toFixed(2)})"`;
}

function layerSubpaths(l) {
  if (Array.isArray(l.subpaths) && l.subpaths.length) return l.subpaths;
  return l.d ? [{ d: l.d, fillRule: l.fillRule || 'evenodd' }] : [];
}

function renderArtworkLayersToSvg(artwork, color, glowId, allowGlow) {
  let out = '';
  for (const l of artwork.layers || []) {
    const sps = layerSubpaths(l);
    if (!sps.length) continue;
    const pathTags = sps
      .map((sp) => `<path d="${sp.d}" fill="${escapeXml(color)}" fill-rule="${sp.fillRule || 'evenodd'}"/>`)
      .join('');
    if (l.role === 'glow') {
      if (!allowGlow || !glowId) continue;
      const op = Math.min(0.68, (l.glowStrength || 0) * 0.72);
      if (sps.length === 1) {
        out += `<path d="${sps[0].d}" fill="${escapeXml(color)}" fill-rule="${sps[0].fillRule || 'evenodd'}" opacity="${op.toFixed(2)}" filter="url(#${glowId})"/>`;
      } else {
        out += `<g opacity="${op.toFixed(2)}" filter="url(#${glowId})">${pathTags}</g>`;
      }
    } else {
      out += pathTags;
    }
  }
  return out;
}

export function buildSvgMarkup({
  artwork = null,
  items = null,
  width = 1200,
  height = 900,
  fgColor = '#f6f8fb',
  bgColor = '#000000',
  transparent = false,
  stencilClean = false,
  includeGlow = true,
  title = 'THXRN Export',
}) {
  const stack = Array.isArray(items)
    ? items
    : artwork
      ? [{ name: 'Layer 1', artwork, opacity: 100, blendMode: 'source-over', color: null, transform: null, pivot: null }]
      : [];

  const lightBg = isLightColor(bgColor || '#000000');
  const defsList = [];
  let body = '';

  stack.forEach((item, idx) => {
    const art = item.artwork;
    if (!art || !art.layers?.length) return;
    const itemColor = stencilClean ? '#000000' : (item.color || fgColor);
    const allowGlow = includeGlow && !stencilClean && !lightBg && (art.glowStrength || 0) > 0.04;
    let glowId = null;
    if (allowGlow) {
      glowId = stack.length === 1 ? 'sigil-glow' : `sigil-glow-${idx}`;
      const std = Math.max(0.8, (art.glowStrength || 0) * 10);
      defsList.push(
        `    <filter id="${glowId}" x="-15%" y="-15%" width="130%" height="130%">` +
          `<feGaussianBlur in="SourceGraphic" stdDeviation="${std.toFixed(2)}" result="b1"/>` +
          `<feGaussianBlur in="SourceGraphic" stdDeviation="${(std * 0.38).toFixed(2)}" result="b2"/>` +
          `<feMerge><feMergeNode in="b1"/><feMergeNode in="b2"/></feMerge>` +
          `</filter>`,
      );
    }

    const inner = renderArtworkLayersToSvg(art, itemColor, glowId, allowGlow);
    if (!inner) return;
    const trAttr = buildSvgTransformAttr(item.transform, item.pivot);
    const op = Math.max(0, Math.min(1, (item.opacity ?? 100) / 100));
    const cssBlend = stencilClean ? 'normal' : CANVAS_TO_CSS_BLEND[item.blendMode] || 'normal';
    const needsGroup = stack.length > 1 || op < 0.999 || cssBlend !== 'normal' || trAttr !== '';

    if (!needsGroup) {
      body += `\n  ${inner}`;
    } else {
      const styleAttr = cssBlend !== 'normal' ? ` style="mix-blend-mode:${cssBlend}"` : '';
      const opAttr = op < 0.999 ? ` opacity="${op.toFixed(3)}"` : '';
      body += `\n  <g id="layer-${idx + 1}"${trAttr}${opAttr}${styleAttr}>${inner}</g>`;
    }
  });

  const defs = defsList.length ? `\n  <defs>\n${defsList.join('\n')}\n  </defs>` : '';
  const bgRect = transparent ? '' : `\n  <rect width="${width}" height="${height}" fill="${escapeXml(bgColor)}"/>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="geometricPrecision">
  <title>${escapeXml(title)}</title>${defs}${bgRect}${body}
</svg>
`;
}

export async function exportPngDataUrl({
  artwork = null,
  items = null,
  width = 1200,
  height = 900,
  scale = 2,
  fgColor = '#f6f8fb',
  bgColor = '#000000',
  transparent = false,
  stencilClean = false,
}) {
  const stack = Array.isArray(items)
    ? items
    : artwork
      ? [{ artwork, opacity: 100, blendMode: 'source-over', color: null, transform: null, pivot: null }]
      : [];

  const outW = Math.round(width * scale);
  const outH = Math.round(height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  ctx.save();
  ctx.scale(scale, scale);

  if (!transparent) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);
  }

  const lightBg = isLightColor(bgColor);

  for (const item of stack) {
    const art = item.artwork;
    if (!art || !art.layers?.length) continue;
    const itemColor = stencilClean ? '#000000' : (item.color || fgColor);
    const allowGlow = !stencilClean && !lightBg && (art.glowStrength || 0) > 0.04;
    const layerAlpha = Math.max(0, Math.min(1, (item.opacity ?? 100) / 100));

    ctx.save();
    ctx.globalAlpha = layerAlpha;
    ctx.globalCompositeOperation = stencilClean ? 'source-over' : (item.blendMode || 'source-over');

    if (item.transform && item.pivot && !isIdentityTransform(item.transform)) {
      const tr = item.transform;
      const sx = (tr.scaleX ?? 1) * (tr.flipX ? -1 : 1);
      const sy = (tr.scaleY ?? 1) * (tr.flipY ? -1 : 1);
      ctx.translate(item.pivot.x + (tr.tx || 0), item.pivot.y + (tr.ty || 0));
      ctx.rotate(((tr.rotation || 0) * Math.PI) / 180);
      ctx.scale(sx, sy);
      ctx.translate(-item.pivot.x, -item.pivot.y);
    }

    for (const layer of art.layers) {
      const sps = layerSubpaths(layer);
      if (!sps.length) continue;
      if (layer.role === 'glow') {
        if (!allowGlow) continue;
        ctx.save();
        ctx.fillStyle = itemColor;
        ctx.globalAlpha = layerAlpha * Math.min(0.65, layer.glowStrength * 0.72);
        ctx.shadowColor = itemColor;
        ctx.shadowBlur = layer.glowStrength * 22 * scale;
        for (const sp of sps) ctx.fill(new Path2D(sp.d), sp.fillRule || 'evenodd');
        ctx.restore();
      } else {
        ctx.fillStyle = itemColor;
        for (const sp of sps) ctx.fill(new Path2D(sp.d), sp.fillRule || 'evenodd');
      }
    }
    ctx.restore();
  }

  ctx.restore();
  return canvas.toDataURL('image/png');
}
