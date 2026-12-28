// Project serialization (.sigil JSON v5) with unified Photoshop-style layer transforms,
// per-layer line colors, and backward compatibility with v1-v4 (legacy removed script layers are skipped cleanly).

export const PROJECT_VERSION = 5;

const DEFAULT_PARAMS = {
  density: 62,
  thornLength: 70,
  thickness: 56,
  curvature: 66,
  ornaments: 68,
  glow: 18,
};

export function defaultTransform() {
  return { tx: 0, ty: 0, scaleX: 1, scaleY: 1, rotation: 0, flipX: false, flipY: false };
}

function sanitizeTransform(t, fallback = null) {
  const f = fallback || defaultTransform();
  return {
    tx: typeof t?.tx === 'number' && isFinite(t.tx) ? t.tx : f.tx,
    ty: typeof t?.ty === 'number' && isFinite(t.ty) ? t.ty : f.ty,
    scaleX: typeof t?.scaleX === 'number' && isFinite(t.scaleX) && t.scaleX > 0.05 ? t.scaleX : f.scaleX,
    scaleY: typeof t?.scaleY === 'number' && isFinite(t.scaleY) && t.scaleY > 0.05 ? t.scaleY : f.scaleY,
    rotation: typeof t?.rotation === 'number' && isFinite(t.rotation) ? t.rotation : f.rotation,
    flipX: Boolean(t?.flipX ?? f.flipX),
    flipY: Boolean(t?.flipY ?? f.flipY),
  };
}

function sanitizePoints(pts) {
  return Array.isArray(pts)
    ? pts
        .filter((p) => p && typeof p.x === 'number' && typeof p.y === 'number' && isFinite(p.x) && isFinite(p.y))
        .map((p) => ({ x: p.x, y: p.y, p: typeof p.p === 'number' ? p.p : 0.58 }))
    : [];
}

function sanitizeParams(p) {
  return {
    density: typeof p?.density === 'number' ? p.density : DEFAULT_PARAMS.density,
    thornLength: typeof p?.thornLength === 'number' ? p.thornLength : DEFAULT_PARAMS.thornLength,
    thickness: typeof p?.thickness === 'number' ? p.thickness : DEFAULT_PARAMS.thickness,
    curvature: typeof p?.curvature === 'number' ? p.curvature : DEFAULT_PARAMS.curvature,
    ornaments: typeof p?.ornaments === 'number' ? p.ornaments : DEFAULT_PARAMS.ornaments,
    glow: typeof p?.glow === 'number' ? p.glow : DEFAULT_PARAMS.glow,
  };
}

function sanitizeStrokes(arr, prefix = 's') {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s, idx) => ({
      id: s?.id || `${prefix}-${Date.now()}-${idx}`,
      kind: typeof s?.kind === 'string' ? s.kind : 'free',
      points: sanitizePoints(s?.points),
    }))
    .filter((s) => s.points.length >= 2);
}

export function serializeProject(state) {
  const serializedLayers = (state.layers || [])
    .filter((l) => l.type === 'trace' || l.type === 'vector')
    .map((l) => {
    const tr = sanitizeTransform(l.transform);
    const base = {
      id: l.id,
      name: l.name,
      type: l.type === 'trace' ? 'trace' : 'vector',
      visible: Boolean(l.visible),
      locked: Boolean(l.locked),
      opacity: typeof l.opacity === 'number' ? l.opacity : 100,
      blendMode: typeof l.blendMode === 'string' ? l.blendMode : 'source-over',
      transform: {
        tx: Number(tr.tx.toFixed(2)),
        ty: Number(tr.ty.toFixed(2)),
        scaleX: Number(tr.scaleX.toFixed(4)),
        scaleY: Number(tr.scaleY.toFixed(4)),
        rotation: Number(tr.rotation.toFixed(2)),
        flipX: tr.flipX,
        flipY: tr.flipY,
      },
      pivot: l.pivot ? { x: Number(l.pivot.x.toFixed(2)), y: Number(l.pivot.y.toFixed(2)) } : null,
    };

    if (base.type === 'trace') {
      return {
        ...base,
        dataUrl: l.dataUrl || '',
        naturalW: l.naturalW || 100,
        naturalH: l.naturalH || 100,
      };
    }

    return {
      ...base,
      color: typeof l.color === 'string' && l.color ? l.color : null,
      styleId: l.styleId || 'chrome-thorns',
      seed: typeof l.seed === 'number' ? l.seed : 104,
      symmetry: l.symmetry || 'none',
      overlapMode: l.overlapMode === 'cutout' ? 'cutout' : 'solid',
      params: { ...sanitizeParams(l.params) },
      strokes: (l.strokes || []).map((s) => ({
        id: s.id,
        kind: s.kind,
        points: s.points.map((p) => ({
          x: Number(p.x.toFixed(2)),
          y: Number(p.y.toFixed(2)),
          p: Number((p.p ?? 0.58).toFixed(3)),
        })),
      })),
    };
  });

  return JSON.stringify(
    {
      format: 'draw-to-sigilism',
      version: PROJECT_VERSION,
      savedAt: new Date().toISOString(),
      canvasSize: state.canvasSize,
      showSketch: state.showSketch,
      colorMode: state.colorMode,
      customBg: state.customBg,
      customFg: state.customFg,
      activeLayerId: state.activeLayerId,
      layers: serializedLayers,
    },
    null,
    2,
  );
}

export function parseProject(jsonText) {
  const data = JSON.parse(jsonText);
  if (!data || typeof data !== 'object') {
    throw new Error('El archivo no es un proyecto válido de DrawToSigilism.');
  }

  const canvasSize =
    data.canvasSize && data.canvasSize.width > 100 && data.canvasSize.height > 100
      ? { width: data.canvasSize.width, height: data.canvasSize.height }
      : { width: 1200, height: 900 };

  let layers = [];

  if (Array.isArray(data.layers)) {
    layers = data.layers.map((l, idx) => {
      if (l?.type === 'trace' && typeof l.dataUrl === 'string' && l.dataUrl) {
        // Migrate legacy v2 trace x/y/scale/rotation cleanly if transform absent
        const legacyTr = !l.transform
          ? {
              tx: (typeof l.x === 'number' ? l.x : canvasSize.width * 0.5) - canvasSize.width * 0.5,
              ty: (typeof l.y === 'number' ? l.y : canvasSize.height * 0.5) - canvasSize.height * 0.5,
              scaleX: (typeof l.scale === 'number' ? l.scale : 100) / 100,
              scaleY: (typeof l.scale === 'number' ? l.scale : 100) / 100,
              rotation: typeof l.rotation === 'number' ? l.rotation : 0,
              flipX: false,
              flipY: false,
            }
          : null;
        return {
          id: l.id || `trace-${idx}`,
          name: typeof l.name === 'string' ? l.name : `Calco ${idx + 1}`,
          type: 'trace',
          visible: typeof l.visible === 'boolean' ? l.visible : true,
          locked: Boolean(l.locked),
          opacity: typeof l.opacity === 'number' ? l.opacity : 42,
          blendMode: typeof l.blendMode === 'string' ? l.blendMode : 'source-over',
          transform: sanitizeTransform(l.transform || legacyTr),
          pivot: l.pivot && typeof l.pivot.x === 'number' ? { x: l.pivot.x, y: l.pivot.y } : { x: canvasSize.width * 0.5, y: canvasSize.height * 0.5 },
          dataUrl: l.dataUrl,
          naturalW: l.naturalW || 400,
          naturalH: l.naturalH || 400,
        };
      }
      if (l?.type === 'script') {
        return null;
      }
      return {
        id: l?.id || `layer-${idx}`,
        name: typeof l?.name === 'string' ? l.name : `Capa ${idx + 1}`,
        type: 'vector',
        visible: typeof l?.visible === 'boolean' ? l.visible : true,
        locked: Boolean(l?.locked),
        opacity: typeof l?.opacity === 'number' ? l.opacity : 100,
        blendMode: typeof l?.blendMode === 'string' ? l.blendMode : 'source-over',
        transform: sanitizeTransform(l?.transform),
        pivot: l?.pivot && typeof l.pivot.x === 'number' ? { x: l.pivot.x, y: l.pivot.y } : null,
        color: typeof l?.color === 'string' && l.color ? l.color : null,
        styleId: typeof l?.styleId === 'string' ? l.styleId : 'chrome-thorns',
        seed: typeof l?.seed === 'number' ? l.seed : 104 + idx * 31,
        symmetry: typeof l?.symmetry === 'string' ? l.symmetry : 'none',
        overlapMode: l?.overlapMode === 'cutout' ? 'cutout' : 'solid',
        params: sanitizeParams(l?.params),
        strokes: sanitizeStrokes(l?.strokes, `s${idx}`),
      };
    }).filter(Boolean);
  } else if (Array.isArray(data.strokes)) {
    if (data.traceImage && typeof data.traceImage.dataUrl === 'string') {
      layers.push({
        id: 'trace-legacy',
        name: data.traceImage.name || 'Calco',
        type: 'trace',
        visible: typeof data.traceImage.visible === 'boolean' ? data.traceImage.visible : true,
        locked: true,
        opacity: typeof data.traceImage.opacity === 'number' ? data.traceImage.opacity : 42,
        blendMode: 'source-over',
        transform: sanitizeTransform({
          tx: (data.traceImage.x ?? canvasSize.width * 0.5) - canvasSize.width * 0.5,
          ty: (data.traceImage.y ?? canvasSize.height * 0.5) - canvasSize.height * 0.5,
          scaleX: (data.traceImage.scale ?? 100) / 100,
          scaleY: (data.traceImage.scale ?? 100) / 100,
          rotation: data.traceImage.rotation ?? 0,
        }),
        pivot: { x: canvasSize.width * 0.5, y: canvasSize.height * 0.5 },
        dataUrl: data.traceImage.dataUrl,
        naturalW: 400,
        naturalH: 400,
      });
    }
    layers.push({
      id: 'layer-1',
      name: 'Capa 1',
      type: 'vector',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      transform: defaultTransform(),
      pivot: null,
      color: null,
      styleId: typeof data.styleId === 'string' ? data.styleId : 'chrome-thorns',
      seed: typeof data.seed === 'number' ? data.seed : 104,
      symmetry: typeof data.symmetry === 'string' ? data.symmetry : 'none',
      overlapMode: data.overlapMode === 'cutout' ? 'cutout' : 'solid',
      params: sanitizeParams(data.params),
      strokes: sanitizeStrokes(data.strokes),
    });
  } else {
    throw new Error('El archivo no contiene capas ni trazos válidos.');
  }

  if (!layers.length) {
    layers.push({
      id: 'layer-1',
      name: 'Capa 1',
      type: 'vector',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      transform: defaultTransform(),
      pivot: null,
      color: null,
      styleId: 'chrome-thorns',
      seed: 104,
      symmetry: 'none',
      overlapMode: 'solid',
      params: { ...DEFAULT_PARAMS },
      strokes: [],
    });
  }

  const activeLayerId = layers.some((l) => l.id === data.activeLayerId)
    ? data.activeLayerId
    : layers[layers.length - 1].id;

  return {
    canvasSize,
    showSketch: typeof data.showSketch === 'boolean' ? data.showSketch : false,
    colorMode: typeof data.colorMode === 'string' ? data.colorMode : 'default',
    customBg: typeof data.customBg === 'string' ? data.customBg : '#000000',
    customFg: typeof data.customFg === 'string' ? data.customFg : '#f6f8fb',
    activeLayerId,
    layers,
  };
}
