// DrawToSigilism v1.8 — Bilingual Studio (English default / Spanish toggle in Settings),
// Floating Obsidian Glass Docks, Draggable Side Cards & Unified Photoshop Free Transform.

import { ICONS } from './icons.js';
import { DEFAULT_LANG, STRINGS } from './i18n.js';
import { buildStyleThumbnailSvg } from './thumbnails.js';
import { STYLES, generateArtwork, getStyle } from '../core/styles/index.js';
import {
  buildSvgMarkup,
  exportPngDataUrl,
  isIdentityTransform,
  resolvePalette,
} from '../core/exporter.js';
import { defaultTransform, parseProject, serializeProject } from '../core/project.js';
import { clamp, vec } from '../core/math.js';

const CANVAS_W = 1200;
const CANVAS_H = 900;
const MAX_HISTORY = 50;
const LANG_KEY = 'sigil-ui-lang-v1';

function resolveInitialLang() {
  if (window.location.search.includes('lang=es')) return 'es';
  if (window.location.search.includes('lang=en')) return 'en';
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {}
  return DEFAULT_LANG;
}

function t() {
  return STRINGS[state?.lang || DEFAULT_LANG] || STRINGS.en;
}

function toolDisplayName(toolId) {
  const s = t();
  const map = { free: s.toolFree, line: s.toolLine, curve: s.toolCurve, eraser: s.toolEraser, transform: s.toolMove };
  return map[toolId] || toolId;
}

const DEFAULT_PARAMS = {
  density: 62,
  thornLength: 70,
  thickness: 56,
  curvature: 66,
  ornaments: 68,
  glow: 18,
};

let uidCounter = 1;
function nextId(prefix = 'layer') {
  return `${prefix}-${Date.now().toString(36)}-${uidCounter++}`;
}

function makeVectorLayer(overrides = {}) {
  const num = overrides._num ?? (state.layers.filter((l) => l.type === 'vector').length + 1);
  return {
    id: overrides.id || nextId('vec'),
    name: overrides.name || `${t().defaultLayerPrefix} ${num}`,
    type: 'vector',
    visible: overrides.visible ?? true,
    locked: overrides.locked ?? false,
    opacity: overrides.opacity ?? 100,
    blendMode: overrides.blendMode || 'source-over',
    transform: { ...defaultTransform(), ...(overrides.transform || {}) },
    pivot: overrides.pivot ? { ...overrides.pivot } : null,
    color: overrides.color || null,
    styleId: overrides.styleId || 'chrome-thorns',
    seed: overrides.seed ?? 104,
    symmetry: overrides.symmetry || 'none',
    overlapMode: overrides.overlapMode === 'cutout' ? 'cutout' : 'solid',
    params: { ...DEFAULT_PARAMS, ...(overrides.params || {}) },
    strokes: overrides.strokes || [],
  };
}

const layerCache = new Map(); // layerId -> { key, artwork, compiledPaths, restBounds, genMs }
const imageCache = new Map(); // dataUrl -> HTMLImageElement

const state = {
  canvasSize: { width: CANVAS_W, height: CANVAS_H },
  lang: resolveInitialLang(), // English strictly by default!
  theme: 'dark', // ALWAYS dark by default on first open!
  tool: 'free',
  showSketch: false,
  showGrid: true,
  panelCollapsed: false,
  colorMode: 'default',
  customBg: '#000000',
  customFg: '#f6f8fb',
  layers: [],
  activeLayerId: null,
  history: [],
  future: [],
  currentFilePath: null,
  isDirty: false,
  dragLayerId: null,
  dragCardId: null,
  xformDrag: null, // active Photoshop Free Transform drag descriptor
  view: { zoom: 1, offsetX: 0, offsetY: 0 },
  activeStroke: null,
  curveDraft: null,
  hoverEraserId: null,
  spaceDown: false,
  panning: null,
  eraserDirty: false,
  lastGenMs: 0,
};

state.layers = [makeVectorLayer({ _num: 1 })];
state.activeLayerId = state.layers[0].id;

// DOM references
const isDesktop = Boolean(window.sigilAPI?.isDesktop);
const htmlRoot = document.documentElement;
htmlRoot.classList.add(isDesktop ? 'is-desktop' : 'is-web');
const metaThemeColor = document.getElementById('meta-theme-color');
const shell = document.querySelector('.studio-shell');
const winTitleEl = document.getElementById('win-title');
const viewport = document.getElementById('viewport');
const canvasStage = document.getElementById('canvas-stage');
const canvas = document.getElementById('main-canvas');
const ctx = canvas.getContext('2d');
const emptyHint = document.getElementById('empty-hint');
const toastEl = document.getElementById('toast');

const btnThemeToggle = document.getElementById('btn-theme-toggle');
const btnDrawerToggle = document.getElementById('btn-drawer-toggle');
const mobilePanelsDialog = document.getElementById('mobile-panels-dialog');
const mobilePanelsScroller = document.getElementById('mobile-panels-scroller');
const mobilePanelsSheet = document.getElementById('mobile-panels-sheet');
const mobilePanelsBody = document.getElementById('mobile-panels-body');
const btnDrawerClose = document.getElementById('btn-drawer-close');
const kbdNewEl = document.getElementById('kbd-new');
const helpKbdTEl = document.getElementById('help-kbd-t');
const btnSettings = document.getElementById('btn-settings');
const settingsDialog = document.getElementById('settings-dialog');
const btnSettingsClose = document.getElementById('btn-settings-close');
const btnSettingsDone = document.getElementById('btn-settings-done');
const dlgLangSelect = document.getElementById('dlg-lang-select');
const dlgThemeSelect = document.getElementById('dlg-theme-select');
const dlgToolSideSelect = document.getElementById('dlg-toolside-select');
const btnDlgResetLayout = document.getElementById('btn-dlg-reset-layout');
const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');
const btnClear = document.getElementById('btn-clear');
const btnZoomFit = document.getElementById('btn-zoom-fit');
const btnSketchToggle = document.getElementById('btn-sketch-toggle');
const btnGridToggle = document.getElementById('btn-grid-toggle');
const btnSymDock = document.getElementById('btn-sym-dock');
const symPopover = document.getElementById('sym-popover');
const symSelect = document.getElementById('sym-select');
const overlapSeg = document.getElementById('overlap-seg');
const btnVary = document.getElementById('btn-vary');
const adjustTargetLabel = document.getElementById('adjust-target-label');
const chkTransparent = document.getElementById('chk-transparent');
const selPngScale = document.getElementById('sel-png-scale');
const selResPreset = document.getElementById('sel-res-preset');
const inpResW = document.getElementById('inp-res-w');
const inpResH = document.getElementById('inp-res-h');
const btnApplyRes = document.getElementById('btn-apply-res');
const imgResBadge = document.getElementById('img-res-badge');
const customColorsWrap = document.getElementById('custom-colors');
const inputFg = document.getElementById('input-fg');
const inputBg = document.getElementById('input-bg');
const quickLineColor = document.getElementById('quick-line-color');
const quickBgColor = document.getElementById('quick-bg-color');

const helpDialog = document.getElementById('help-dialog');
const btnHelpClose = document.getElementById('btn-help-close');

// Floating Transform options bar
const transformBar = document.getElementById('transform-bar');
const xformMenu = document.getElementById('xform-menu');
const xformMenuTitle = document.getElementById('xform-menu-title');
const tbLayerName = document.getElementById('tb-layer-name');
const tbScale = document.getElementById('tb-scale');
const tbRot = document.getElementById('tb-rot');
const tbFlipH = document.getElementById('tb-flip-h');
const tbFlipV = document.getElementById('tb-flip-v');
const tbReset = document.getElementById('tb-reset');
const tbDone = document.getElementById('tb-done');

// Tracing image button
const btnTraceImg = document.getElementById('btn-trace-img');

// Dock zones
const dockLeftEl = document.getElementById('dock-left');
const dockRightEl = document.getElementById('dock-right');

// Layers dock DOM
const layerListEl = document.getElementById('layer-list');
const layerBlendEl = document.getElementById('layer-blend');
const layerOpacityEl = document.getElementById('layer-opacity');
const valLayerOpacityEl = document.getElementById('val-layer-opacity');
const btnLayerAdd = document.getElementById('btn-layer-add');
const btnLayerTrace = document.getElementById('btn-layer-trace');
const btnLayerDup = document.getElementById('btn-layer-dup');
const btnLayerMerge = document.getElementById('btn-layer-merge');
const btnLayerUp = document.getElementById('btn-layer-up');
const btnLayerDown = document.getElementById('btn-layer-down');
const btnLayerDel = document.getElementById('btn-layer-del');

const statusTool = document.getElementById('status-tool');
const statusLayer = document.getElementById('status-layer');
const statusRes = document.getElementById('status-res');
const statusZoom = document.getElementById('status-zoom');
const statusPerf = document.getElementById('status-perf');

let toastTimer = null;
let regenRaf = 0;
let renderRaf = 0;

function showToast(msg, ms = 2000) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
}

// ---------- Theme (STRICTLY dark by default on first open; only persists on explicit toggle) ----------
const THEME_KEY = 'sigil-ui-theme-v2';

function applyTheme(theme, persist = false) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  htmlRoot.setAttribute('data-theme', state.theme);
  if (metaThemeColor) metaThemeColor.setAttribute('content', state.theme === 'light' ? '#eceff4' : '#17191e');
  btnThemeToggle.innerHTML = state.theme === 'dark' ? ICONS.sun : ICONS.moon;
  btnThemeToggle.title = state.theme === 'dark' ? t().tipThemeDark : t().tipThemeLight;
  if (dlgThemeSelect) dlgThemeSelect.value = state.theme;
  window.sigilAPI?.setTitlebarTheme?.(state.theme);
  if (persist) {
    try { localStorage.setItem(THEME_KEY, state.theme); } catch {}
  }
}

function hasAnyContent() {
  return state.layers.some((l) => (l.type === 'trace' && l.dataUrl) || (l.type === 'vector' && l.strokes?.length > 0));
}

function setDirty(flag) {
  const next = Boolean(flag);
  if (state.isDirty === next) return;
  state.isDirty = next;
  updateWindowTitle();
}

function markDirty() {
  if (!state.isDirty) setDirty(true);
}

function updateWindowTitle() {
  const fname = state.currentFilePath ? state.currentFilePath.split(/[\\/]/).pop() : t().untitled;
  const dirtyMark = state.isDirty && hasAnyContent() ? ' •' : '';
  const label = `THXRN v1.15 · ${fname}${dirtyMark}`;
  if (winTitleEl) winTitleEl.textContent = label;
  document.title = label;
}

window.addEventListener('beforeunload', (e) => {
  if (state.isDirty && hasAnyContent()) {
    e.preventDefault();
    e.returnValue = '';
  }
});

function applyTranslations() {
  const s = t();
  htmlRoot.setAttribute('lang', state.lang);
  htmlRoot.style.setProperty('--drop-label', `"${s.dropHere}"`);

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (typeof s[key] === 'string') el.textContent = s[key];
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.dataset.i18nTitle;
    if (typeof s[key] === 'string') {
      el.title = !isDesktop && key === 'tipMove' ? s[key].replace(' / Ctrl+T', '') : s[key];
    }
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.dataset.i18nHtml;
    if (typeof s[key] === 'string') el.innerHTML = s[key];
  });

  if (dlgLangSelect) dlgLangSelect.value = state.lang;
  if (dlgThemeSelect) dlgThemeSelect.value = state.theme;
  if (dlgToolSideSelect) dlgToolSideSelect.value = dockLayout.toolSide;

  btnThemeToggle.title = state.theme === 'dark' ? s.tipThemeDark : s.tipThemeLight;
  updateWindowTitle();
  syncPngScaleLabels();
  refreshStyleCardsText();
  syncControlsFromActiveLayer();
  renderLayerList();
  updateStatus();
}

function setLanguage(lang, persist = false) {
  state.lang = lang === 'es' ? 'es' : 'en';
  if (persist) {
    try { localStorage.setItem(LANG_KEY, state.lang); } catch {}
  }
  applyTranslations();
}

function initTheme() {
  if (window.location.search.includes('theme=light')) {
    applyTheme('light', false);
    return;
  }
  if (window.location.search.includes('theme=dark')) {
    applyTheme('dark', false);
    return;
  }
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch {}
  applyTheme(saved === 'light' ? 'light' : 'dark', false);
}

btnThemeToggle.addEventListener('click', () => {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
});

// ---------- Layer Helpers ----------
function getActiveLayer() {
  return state.layers.find((l) => l.id === state.activeLayerId) || state.layers[state.layers.length - 1] || null;
}
function getActiveLayerIndex() {
  return state.layers.findIndex((l) => l.id === state.activeLayerId);
}
function effectiveLayerColor(layer, pal) {
  if (pal.isStencil) return '#000000';
  return (layer && layer.type === 'vector' && layer.color) ? layer.color : pal.fg;
}
function ensureVectorTarget() {
  const active = getActiveLayer();
  if (active && active.type === 'vector') return active;
  const fallback = [...state.layers].reverse().find((l) => l.type === 'vector');
  if (fallback) {
    state.activeLayerId = fallback.id;
    renderLayerList();
    syncControlsFromActiveLayer();
    return fallback;
  }
  const created = makeVectorLayer();
  state.layers.push(created);
  state.activeLayerId = created.id;
  renderLayerList();
  syncControlsFromActiveLayer();
  return created;
}

// ---------- Undo / Redo ----------
function cloneLayerData(l) {
  const tr = { ...defaultTransform(), ...(l.transform || {}) };
  const pivot = l.pivot ? { ...l.pivot } : null;
  if (l.type === 'trace') return { ...l, transform: tr, pivot };
  return {
    ...l,
    transform: tr,
    pivot,
    params: { ...l.params },
    strokes: (l.strokes || []).map((s) => ({
      id: s.id,
      kind: s.kind,
      points: s.points.map((p) => ({ x: p.x, y: p.y, p: p.p })),
    })),
  };
}

function pushUndoSnapshot() {
  state.history.push({
    activeLayerId: state.activeLayerId,
    canvasSize: { ...state.canvasSize },
    layers: state.layers.map(cloneLayerData),
  });
  if (state.history.length > MAX_HISTORY) state.history.shift();
  state.future.length = 0;
  markDirty();
  syncHistoryButtons();
}

function restoreSnapshot(snap) {
  const sizeChanged = snap.canvasSize && (snap.canvasSize.width !== state.canvasSize.width || snap.canvasSize.height !== state.canvasSize.height);
  if (snap.canvasSize) state.canvasSize = { ...snap.canvasSize };
  state.layers = snap.layers.map(cloneLayerData);
  state.activeLayerId = state.layers.some((l) => l.id === snap.activeLayerId)
    ? snap.activeLayerId
    : state.layers[state.layers.length - 1]?.id || null;
  state.curveDraft = null;
  syncHistoryButtons();
  ensureAllTraceImagesLoaded();
  syncResolutionUI();
  syncControlsFromActiveLayer();
  if (sizeChanged) { layerCache.clear(); fitView(); }
  renderLayerList();
  scheduleRegen();
}

function undo() {
  if (!state.history.length) return;
  state.future.push({
    activeLayerId: state.activeLayerId,
    canvasSize: { ...state.canvasSize },
    layers: state.layers.map(cloneLayerData),
  });
  restoreSnapshot(state.history.pop());
}

function redo() {
  if (!state.future.length) return;
  state.history.push({
    activeLayerId: state.activeLayerId,
    canvasSize: { ...state.canvasSize },
    layers: state.layers.map(cloneLayerData),
  });
  restoreSnapshot(state.future.pop());
}

function syncHistoryButtons() {
  btnUndo.disabled = state.history.length === 0;
  btnRedo.disabled = state.future.length === 0;
}

// ---------- Collapsible & Rearrangeable Dockable Studio Cards ----------
const LAYOUT_KEY = 'sigil-studio-layout-v1';
const ALL_CARD_IDS = ['style', 'image', 'layers'];
const DEFAULT_LAYOUT = {
  left: [],
  right: ['style', 'image', 'layers'], // Capas anchored at bottom by default
  collapsed: {},
  toolSide: 'left',
};

let dockLayout = loadDockLayout();

function sanitizeLayout(raw) {
  const seen = new Set();
  const pick = (arr) => (Array.isArray(arr) ? arr.filter((id) => {
    if (!ALL_CARD_IDS.includes(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  }) : []);
  const left = pick(raw?.left);
  const right = pick(raw?.right);
  for (const id of ALL_CARD_IDS) if (!seen.has(id)) right.push(id);
  const collapsed = raw?.collapsed && typeof raw.collapsed === 'object' ? { ...raw.collapsed } : {};
  const toolSide = raw?.toolSide === 'right' ? 'right' : 'left';
  return { left, right, collapsed, toolSide };
}

function loadDockLayout() {
  if (window.location.search.includes('layout=split')) {
    return sanitizeLayout({ left: ['layers'], right: ['style', 'image'], collapsed: {}, toolSide: 'left' });
  }
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (raw) return sanitizeLayout(JSON.parse(raw));
  } catch {}
  return sanitizeLayout(DEFAULT_LAYOUT);
}

function saveDockLayout() {
  if (window.location.search.includes('layout=')) return;
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(dockLayout)); } catch {}
}

const compactMq = window.matchMedia('(max-width: 960px)');
function isCompactViewport() {
  return compactMq.matches;
}

let drawerState = 'closed'; // 'closed' | 'opening' | 'open' | 'closing'
let drawerSawVisible = false;

async function openPanelsDrawer() {
  if (!mobilePanelsDialog || !mobilePanelsScroller || mobilePanelsDialog.open) return;
  closeAllMenus();
  symPopover.hidden = true;
  btnSymDock.setAttribute('aria-expanded', 'false');
  drawerState = 'opening';
  drawerSawVisible = false;
  mobilePanelsDialog.showModal();

  if (!CSS.supports('scroll-initial-target', 'nearest')) {
    mobilePanelsScroller.scrollTo({ left: 0, behavior: 'instant' });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }

  mobilePanelsScroller.scrollTo({ left: mobilePanelsScroller.scrollWidth, behavior: 'auto' });
}

function closePanelsDrawer() {
  if (!mobilePanelsDialog || !mobilePanelsScroller || !mobilePanelsDialog.open) return;
  drawerState = 'closing';
  mobilePanelsScroller.scrollTo({ left: 0, behavior: 'auto' });
}

function forceClosePanelsDrawer() {
  if (!mobilePanelsDialog?.open) return;
  drawerState = 'closed';
  drawerSawVisible = false;
  mobilePanelsDialog.close();
  btnDrawerToggle?.setAttribute('aria-expanded', 'false');
}

if (mobilePanelsDialog && mobilePanelsScroller && mobilePanelsSheet) {
  btnDrawerToggle?.addEventListener('click', () => {
    if (mobilePanelsDialog.open) closePanelsDrawer();
    else openPanelsDrawer();
  });
  btnDrawerClose?.addEventListener('click', closePanelsDrawer);
  mobilePanelsDialog.addEventListener('click', (e) => {
    if (!mobilePanelsSheet.contains(e.target)) closePanelsDrawer();
  });
  mobilePanelsDialog.addEventListener('cancel', (e) => {
    if (e.cancelable) {
      e.preventDefault();
      closePanelsDrawer();
    }
  });

  if (!CSS.supports('animation-timeline: scroll()')) {
    mobilePanelsScroller.addEventListener('scroll', () => {
      const w = mobilePanelsSheet.offsetWidth || 1;
      const ratio = clamp(mobilePanelsScroller.scrollLeft / w, 0, 1);
      mobilePanelsDialog.style.setProperty('--drawer-backdrop', ratio.toFixed(3));
    }, { passive: true });
  }

  const drawerObs = new IntersectionObserver(
    (entries) => {
      const entry = entries.at(-1);
      if (!entry || !mobilePanelsDialog.open) return;
      const visibleThreshold = 1 / Math.max(320, window.innerWidth);
      if (entry.intersectionRatio > 0.05) drawerSawVisible = true;
      if (entry.intersectionRatio >= 0.99) {
        drawerState = 'open';
        btnDrawerToggle?.setAttribute('aria-expanded', 'true');
      } else if (
        entry.intersectionRatio < visibleThreshold &&
        (drawerState === 'closing' || drawerState === 'open' || (drawerState === 'opening' && drawerSawVisible))
      ) {
        forceClosePanelsDrawer();
      }
    },
    { root: mobilePanelsDialog, threshold: [0.003, 0.05, 0.99] },
  );
  drawerObs.observe(mobilePanelsSheet);
}

compactMq.addEventListener('change', () => {
  if (!isCompactViewport()) forceClosePanelsDrawer();
  applyDockLayout({ refit: true });
});

function applyDockLayout({ refit = false } = {}) {
  shell.classList.toggle('tools-right', dockLayout.toolSide === 'right');

  const cardEls = new Map();
  document.querySelectorAll('.studio-card[data-card]').forEach((el) => cardEls.set(el.dataset.card, el));

  if (isCompactViewport() && mobilePanelsBody) {
    const orderedIds = [...(dockLayout.right || []), ...(dockLayout.left || [])];
    for (const id of orderedIds) {
      const el = cardEls.get(id);
      if (el) mobilePanelsBody.appendChild(el);
    }
    dockLeftEl.classList.add('is-empty');
    dockRightEl.classList.add('is-empty');
  } else {
    for (const zoneName of ['left', 'right']) {
      const zoneEl = zoneName === 'left' ? dockLeftEl : dockRightEl;
      const ids = dockLayout[zoneName] || [];
      for (const id of ids) {
        const el = cardEls.get(id);
        if (el) zoneEl.appendChild(el);
      }
      zoneEl.classList.toggle('is-empty', ids.length === 0);
    }
  }

  for (const id of ALL_CARD_IDS) {
    const el = cardEls.get(id);
    if (!el) continue;
    const isCollapsed = Boolean(dockLayout.collapsed[id]);
    el.classList.toggle('is-collapsed', isCollapsed);
    el.querySelectorAll('[data-card-toggle]').forEach((btn) => btn.setAttribute('aria-expanded', String(!isCollapsed)));
  }

  if (refit) setTimeout(() => { resizeCanvas(); fitView(); }, 16);
}

function resetDockLayout() {
  dockLayout = sanitizeLayout(DEFAULT_LAYOUT);
  saveDockLayout();
  applyDockLayout({ refit: true });
  if (dlgToolSideSelect) dlgToolSideSelect.value = dockLayout.toolSide;
  showToast(t().toastLayoutReset, 1500);
}

function swapToolSide(targetSide = null) {
  dockLayout.toolSide = targetSide === 'left' || targetSide === 'right'
    ? targetSide
    : (dockLayout.toolSide === 'left' ? 'right' : 'left');
  saveDockLayout();
  applyDockLayout({ refit: true });
  if (dlgToolSideSelect) dlgToolSideSelect.value = dockLayout.toolSide;
  showToast(t().toastToolsMoved(dockLayout.toolSide), 1400);
}

function setCardOpen(cardName, isOpen) {
  dockLayout.collapsed[cardName] = !isOpen;
  saveDockLayout();
  const card = document.querySelector(`.studio-card[data-card="${cardName}"]`);
  if (!card) return;
  card.classList.toggle('is-collapsed', !isOpen);
  card.querySelectorAll('[data-card-toggle]').forEach((btn) => btn.setAttribute('aria-expanded', String(isOpen)));
}

document.querySelectorAll('[data-card-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const name = btn.dataset.cardToggle;
    const card = document.querySelector(`.studio-card[data-card="${name}"]`);
    if (card) setCardOpen(name, card.classList.contains('is-collapsed'));
  });
});

// Drag & Drop Card Reordering Across Left / Right Dock Zones
const dropIndicator = document.createElement('div');
dropIndicator.className = 'card-drop-line';

function clearCardDragVisuals() {
  state.dragCardId = null;
  document.body.classList.remove('is-dragging-card');
  dropIndicator.remove();
  document.querySelectorAll('.studio-card.is-dragging').forEach((el) => {
    el.classList.remove('is-dragging');
    el.draggable = false;
  });
  document.querySelectorAll('.dock-zone.is-drop-active').forEach((el) => el.classList.remove('is-drop-active'));
}

function computeDropIndex(zoneEl, clientY, draggingId) {
  const cards = Array.from(zoneEl.querySelectorAll('.studio-card')).filter((c) => c.dataset.card !== draggingId);
  for (let i = 0; i < cards.length; i++) {
    const r = cards[i].getBoundingClientRect();
    if (clientY < r.top + r.height * 0.5) return { index: i, beforeEl: cards[i] };
  }
  return { index: cards.length, beforeEl: null };
}

function moveCardTo(cardId, targetZone, targetIndex) {
  dockLayout.left = dockLayout.left.filter((id) => id !== cardId);
  dockLayout.right = dockLayout.right.filter((id) => id !== cardId);
  const arr = targetZone === 'left' ? dockLayout.left : dockLayout.right;
  arr.splice(clamp(targetIndex, 0, arr.length), 0, cardId);
  saveDockLayout();
  applyDockLayout({ refit: true });
}

document.querySelectorAll('.studio-card[data-card]').forEach((card) => {
  const head = card.querySelector('.card-head');
  if (!head) return;

  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('select')) {
      card.draggable = false;
      return;
    }
    card.draggable = true;
  });
  head.addEventListener('pointerup', () => { card.draggable = false; });

  card.addEventListener('dragstart', (e) => {
    if (state.dragLayerId || !card.draggable) { e.preventDefault(); return; }
    state.dragCardId = card.dataset.card;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', state.dragCardId); } catch {}
    requestAnimationFrame(() => {
      document.body.classList.add('is-dragging-card');
      card.classList.add('is-dragging');
    });
  });

  card.addEventListener('dragend', clearCardDragVisuals);
});

[dockLeftEl, dockRightEl].forEach((zoneEl) => {
  zoneEl.addEventListener('dragover', (e) => {
    if (!state.dragCardId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    document.querySelectorAll('.dock-zone.is-drop-active').forEach((z) => {
      if (z !== zoneEl) z.classList.remove('is-drop-active');
    });
    zoneEl.classList.add('is-drop-active');
    if (!zoneEl.classList.contains('is-empty')) {
      const { beforeEl } = computeDropIndex(zoneEl, e.clientY, state.dragCardId);
      if (beforeEl) zoneEl.insertBefore(dropIndicator, beforeEl);
      else zoneEl.appendChild(dropIndicator);
    } else {
      dropIndicator.remove();
    }
  });

  zoneEl.addEventListener('dragleave', (e) => {
    if (!zoneEl.contains(e.relatedTarget)) zoneEl.classList.remove('is-drop-active');
  });

  zoneEl.addEventListener('drop', (e) => {
    if (!state.dragCardId) return;
    e.preventDefault();
    const id = state.dragCardId;
    const zone = zoneEl.dataset.zone;
    const { index } = computeDropIndex(zoneEl, e.clientY, id);
    clearCardDragVisuals();
    moveCardTo(id, zone, index);
    showToast(t().toastPanelMoved(zone), 1200);
  });
});

// ---------- Resolution Presets ----------
const RES_PRESETS = ['1200x900', '1080x1080', '1080x1920', '1920x1080', '2560x1440', '3840x2160', '2480x3508'];

function syncPngScaleLabels() {
  const { width: w, height: h } = state.canvasSize;
  const maxPx = 8192;
  let validSelected = false;
  let fallbackVal = '1';
  Array.from(selPngScale.options).forEach((opt) => {
    const sc = parseInt(opt.value, 10) || 1;
    const ow = Math.round(w * sc);
    const oh = Math.round(h * sc);
    const over = ow > maxPx || oh > maxPx;
    opt.textContent = over ? `${sc}× (${ow}×${oh} ${t().toastMaxNote})` : `${sc}× (${ow}×${oh})`;
    opt.disabled = over && sc > 1;
    if (!opt.disabled) fallbackVal = opt.value;
    if (opt.value === selPngScale.value && !opt.disabled) validSelected = true;
  });
  if (!validSelected) selPngScale.value = fallbackVal;
}

function syncResolutionUI() {
  const { width: w, height: h } = state.canvasSize;
  const key = `${w}x${h}`;
  selResPreset.value = RES_PRESETS.includes(key) ? key : 'custom';
  inpResW.value = String(w);
  inpResH.value = String(h);
  imgResBadge.textContent = `${w}×${h}`;
  statusRes.textContent = `${t().canvasWord} ${w}×${h}`;
  syncPngScaleLabels();
}

function applyCanvasResolution(newW, newH) {
  const w = Math.round(clamp(Number(newW) || 1200, 256, 8192));
  const h = Math.round(clamp(Number(newH) || 900, 256, 8192));
  const oldW = state.canvasSize.width;
  const oldH = state.canvasSize.height;
  if (w === oldW && h === oldH) { syncResolutionUI(); return; }

  pushUndoSnapshot();
  const dx = (w - oldW) * 0.5;
  const dy = (h - oldH) * 0.5;
  for (const l of state.layers) {
    if (l.pivot) {
      l.pivot.x += dx;
      l.pivot.y += dy;
    }
    if (l.type === 'vector' && l.strokes?.length) {
      for (const s of l.strokes) {
        for (const p of s.points) {
          p.x += dx;
          p.y += dy;
        }
      }
    }
  }
  state.canvasSize = { width: w, height: h };
  layerCache.clear();
  syncResolutionUI();
  fitView();
  regenerateLayers();
  showToast(t().toastResChanged(w, h), 1500);
}

// ---------- Top Menu Bar Dropdowns ----------
let activeMenu = null;
function closeAllMenus() {
  activeMenu = null;
  document.querySelectorAll('.menu-popup').forEach((p) => { p.hidden = true; });
  document.querySelectorAll('.menu-trigger').forEach((t) => t.setAttribute('aria-expanded', 'false'));
}

function closeXformMenu() {
  if (xformMenu) xformMenu.hidden = true;
}

function openXformMenuAt(clientX, clientY) {
  if (!xformMenu) return;
  const active = getActiveLayer();
  if (!active) return;
  if (active.locked) { showToast(t().toastLayerLockedNamed(active.name)); return; }
  const b = getLayerRestBox(active);
  if (!b) { showToast(t().toastLayerEmpty); return; }

  closeAllMenus();
  symPopover.hidden = true;
  btnSymDock.setAttribute('aria-expanded', 'false');
  if (xformMenuTitle) xformMenuTitle.textContent = active.name;
  xformMenu.hidden = false;

  // Position cleanly inside .workspace bounds (never clipped near panels or edges!)
  const vr = viewport.getBoundingClientRect();
  const mw = xformMenu.offsetWidth || 224;
  const mh = xformMenu.offsetHeight || 290;
  let lx = clientX - vr.left;
  let ly = clientY - vr.top;
  if (lx + mw > vr.width - 10) lx = Math.max(10, vr.width - mw - 10);
  if (ly + mh > vr.height - 10) ly = Math.max(10, vr.height - mh - 10);
  xformMenu.style.left = `${Math.round(lx)}px`;
  xformMenu.style.top = `${Math.round(ly)}px`;
}

function normalizeDeg(deg) {
  let d = ((deg % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return Number(d.toFixed(2));
}

function applyTransformAction(action) {
  closeXformMenu();
  const active = getActiveLayer();
  if (!active) return;
  if (action === 'done') { setTool('free'); return; }
  if (active.locked) { showToast(t().toastLayerLockedNamed(active.name)); return; }

  if (action === 'dup') {
    duplicateActiveLayer();
    return;
  }

  const box = getLayerRestBox(active);
  if (!box) { showToast(t().toastLayerEmpty); return; }

  pushUndoSnapshot();
  if (!active.transform) active.transform = defaultTransform();
  ensureLayerPivot(active);

  if (action === 'rot-180') {
    active.transform.rotation = normalizeDeg((active.transform.rotation || 0) + 180);
  } else if (action === 'rot-90-cw') {
    active.transform.rotation = normalizeDeg((active.transform.rotation || 0) + 90);
  } else if (action === 'rot-90-ccw') {
    active.transform.rotation = normalizeDeg((active.transform.rotation || 0) - 90);
  } else if (action === 'flip-h') {
    active.transform.flipX = !active.transform.flipX;
  } else if (action === 'flip-v') {
    active.transform.flipY = !active.transform.flipY;
  } else if (action === 'center') {
    active.transform.tx = state.canvasSize.width * 0.5 - active.pivot.x;
    active.transform.ty = state.canvasSize.height * 0.5 - active.pivot.y;
  } else if (action === 'fit') {
    const rw = Math.max(8, box.width);
    const rh = Math.max(8, box.height);
    const s = clamp(Math.min((state.canvasSize.width * 0.78) / rw, (state.canvasSize.height * 0.78) / rh), 0.1, 6.0);
    active.transform.scaleX = s;
    active.transform.scaleY = s;
    active.transform.tx = state.canvasSize.width * 0.5 - active.pivot.x;
    active.transform.ty = state.canvasSize.height * 0.5 - active.pivot.y;
  } else if (action === 'reset') {
    active.transform = defaultTransform();
    active.pivot = active.type === 'trace' ? { x: state.canvasSize.width * 0.5, y: state.canvasSize.height * 0.5 } : null;
  }

  syncTransformBar();
  scheduleRender();
}
function openMenu(name) {
  closeAllMenus();
  const popup = document.querySelector(`.menu-popup[data-popup="${name}"]`);
  const trigger = document.querySelector(`.menu-trigger[data-menu="${name}"]`);
  if (!popup || !trigger) return;
  popup.classList.remove('align-right');
  popup.hidden = false;
  const rect = popup.getBoundingClientRect();
  if (rect.right > window.innerWidth - 8) {
    popup.classList.add('align-right');
  }
  trigger.setAttribute('aria-expanded', 'true');
  activeMenu = name;
}
document.querySelectorAll('.menu-trigger').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    symPopover.hidden = true;
    btnSymDock.setAttribute('aria-expanded', 'false');
    if (activeMenu === btn.dataset.menu) closeAllMenus();
    else openMenu(btn.dataset.menu);
  });
  btn.addEventListener('mouseenter', () => {
    if (activeMenu && activeMenu !== btn.dataset.menu) openMenu(btn.dataset.menu);
  });
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.menu-wrap')) closeAllMenus();
  if (!e.target.closest('#sym-popover') && !e.target.closest('#btn-sym-dock')) {
    symPopover.hidden = true;
    btnSymDock.setAttribute('aria-expanded', 'false');
  }
});

// ---------- Image Cache ----------
function loadImageFromDataUrl(dataUrl) {
  if (imageCache.has(dataUrl)) return Promise.resolve(imageCache.get(dataUrl));
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { imageCache.set(dataUrl, img); resolve(img); };
    img.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
    img.src = dataUrl;
  });
}

function ensureAllTraceImagesLoaded() {
  for (const l of state.layers) {
    if (l.type === 'trace' && l.dataUrl && !imageCache.has(l.dataUrl)) {
      loadImageFromDataUrl(l.dataUrl).then((img) => {
        l.naturalW = img.naturalWidth || img.width;
        l.naturalH = img.naturalHeight || img.height;
        scheduleRender();
      }).catch(() => {});
    }
  }
}

async function pickLocalImage(title) {
  if (window.sigilAPI?.isDesktop) {
    const res = await window.sigilAPI.openImage(title);
    if (res.canceled) return null;
    return { name: res.name || 'imagen.png', dataUrl: res.dataUrl };
  }
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files?.[0];
      if (!f) { resolve(null); return; }
      const r = new FileReader();
      r.onload = () => resolve({ name: f.name, dataUrl: String(r.result) });
      r.onerror = () => resolve(null);
      r.readAsDataURL(f);
    };
    inp.click();
  });
}

// ---------- Per-Layer Bounds & Exact Transform Math ----------
function computeRingsBounds(artwork) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const layer of artwork.layers || []) {
    if (layer.role === 'glow' || !layer.rings) continue;
    for (const ring of layer.rings) {
      for (let i = 0; i < ring.length; i++) {
        const pt = ring[i];
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }
    }
  }
  if (!isFinite(minX)) return null;
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY, cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 };
}

function getLayerRestBox(layer) {
  if (!layer) return null;
  if (layer.type === 'trace') {
    const imgEl = imageCache.get(layer.dataUrl);
    if (!imgEl) return null;
    const nw = imgEl.naturalWidth || layer.naturalW || 1;
    const nh = imgEl.naturalHeight || layer.naturalH || 1;
    const baseScale = Math.min((state.canvasSize.width * 0.75) / nw, (state.canvasSize.height * 0.75) / nh);
    const w = nw * baseScale;
    const h = nh * baseScale;
    const px = layer.pivot?.x ?? state.canvasSize.width * 0.5;
    const py = layer.pivot?.y ?? state.canvasSize.height * 0.5;
    return { minX: px - w * 0.5, minY: py - h * 0.5, maxX: px + w * 0.5, maxY: py + h * 0.5, width: w, height: h, cx: px, cy: py, imgEl };
  }
  const entry = layerCache.get(layer.id);
  if (!entry || !entry.restBounds) return null;
  const b = entry.restBounds;
  const px = layer.pivot?.x ?? b.cx;
  const py = layer.pivot?.y ?? b.cy;
  return { ...b, cx: px, cy: py };
}

function ensureLayerPivot(layer) {
  if (layer.pivot) return layer.pivot;
  const b = getLayerRestBox(layer);
  layer.pivot = b ? { x: b.cx, y: b.cy } : { x: state.canvasSize.width * 0.5, y: state.canvasSize.height * 0.5 };
  return layer.pivot;
}

function localToWorld(pt, pivot, tr) {
  const sx = (tr.scaleX ?? 1) * (tr.flipX ? -1 : 1);
  const sy = (tr.scaleY ?? 1) * (tr.flipY ? -1 : 1);
  const rad = ((tr.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const lx = (pt.x - pivot.x) * sx;
  const ly = (pt.y - pivot.y) * sy;
  return {
    x: pivot.x + (tr.tx || 0) + lx * cos - ly * sin,
    y: pivot.y + (tr.ty || 0) + lx * sin + ly * cos,
  };
}

function worldToLayerLocal(wp, layer) {
  const tr = layer.transform || defaultTransform();
  if (isIdentityTransform(tr)) return wp;
  const b = getLayerRestBox(layer);
  const pivot = layer.pivot || (b ? { x: b.cx, y: b.cy } : { x: state.canvasSize.width * 0.5, y: state.canvasSize.height * 0.5 });
  const sx = (tr.scaleX ?? 1) * (tr.flipX ? -1 : 1);
  const sy = (tr.scaleY ?? 1) * (tr.flipY ? -1 : 1);
  const rad = -((tr.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const dx = wp.x - (pivot.x + (tr.tx || 0));
  const dy = wp.y - (pivot.y + (tr.ty || 0));
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  return { x: pivot.x + rx / (Math.abs(sx) > 1e-4 ? sx : 1), y: pivot.y + ry / (Math.abs(sy) > 1e-4 ? sy : 1), p: wp.p };
}

function applyLayerTransform(g, pivot, tr) {
  if (!tr || !pivot || isIdentityTransform(tr)) return;
  const sx = (tr.scaleX ?? 1) * (tr.flipX ? -1 : 1);
  const sy = (tr.scaleY ?? 1) * (tr.flipY ? -1 : 1);
  g.translate(pivot.x + (tr.tx || 0), pivot.y + (tr.ty || 0));
  g.rotate(((tr.rotation || 0) * Math.PI) / 180);
  g.scale(sx, sy);
  g.translate(-pivot.x, -pivot.y);
}

// Compute exact screen-oriented transform gizmo corners + edge midpoints + rotation handle
function getTransformHandles(layer) {
  const b = getLayerRestBox(layer);
  if (!b) return null;
  const tr = layer.transform || defaultTransform();
  const pivot = layer.pivot || { x: b.cx, y: b.cy };
  const cornersLocal = [
    { x: b.minX, y: b.minY, id: 'nw' },
    { x: b.maxX, y: b.minY, id: 'ne' },
    { x: b.maxX, y: b.maxY, id: 'se' },
    { x: b.minX, y: b.maxY, id: 'sw' },
  ];
  const corners = cornersLocal.map((c) => ({ ...localToWorld(c, pivot, tr), id: c.id }));
  const edges = [
    { ...vec.lerp(corners[0], corners[1], 0.5), id: 'n' },
    { ...vec.lerp(corners[1], corners[2], 0.5), id: 'e' },
    { ...vec.lerp(corners[2], corners[3], 0.5), id: 's' },
    { ...vec.lerp(corners[3], corners[0], 0.5), id: 'w' },
  ];
  const center = localToWorld(pivot, pivot, tr);
  // Top midpoint outward normal for rotation stem
  const edgeTop = vec.sub(corners[1], corners[0]);
  const topNorm = vec.norm({ x: edgeTop.y, y: -edgeTop.x }); // points above top edge in canvas coords
  const stemLen = 28 / state.view.zoom;
  const rotHandle = vec.add(edges[0], vec.mul(topNorm, stemLen));
  return { rest: b, pivot, corners, edges, center, rotHandle, cornersLocal };
}

function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = (yi > pt.y) !== (yj > pt.y) && pt.x < ((xj - xi) * (pt.y - yi)) / ((yj - yi) || 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function syncTransformBar() {
  const active = getActiveLayer();
  const show = state.tool === 'transform' && active && (active.type === 'trace' || (active.type === 'vector' && active.strokes.length > 0));
  transformBar.hidden = !show;
  if (!show) return;
  const tr = active.transform || defaultTransform();
  tbLayerName.textContent = active.name;
  const avgScale = ((Math.abs(tr.scaleX ?? 1) + Math.abs(tr.scaleY ?? 1)) * 0.5) * 100;
  if (document.activeElement !== tbScale) tbScale.value = Math.round(avgScale);
  if (document.activeElement !== tbRot) tbRot.value = Math.round(tr.rotation || 0);
}

// ---------- Vector Compilation Cache ----------
function getLayerCacheKey(layer) {
  const s = layer.strokes || [];
  let lenKey = s.length;
  for (let i = 0; i < s.length; i++) lenKey = `${lenKey}:${s[i].id}:${s[i].points.length}`;
  const p = layer.params;
  const om = layer.overlapMode === 'cutout' ? 'cutout' : 'solid';
  return `${layer.styleId}|${layer.seed}|${layer.symmetry}|${om}|${p.density},${p.thornLength},${p.thickness},${p.curvature},${p.ornaments},${p.glow}|${lenKey}`;
}

function compileVectorLayer(layer, force = false) {
  if (!layer || layer.type !== 'vector') return null;
  const key = getLayerCacheKey(layer);
  const existing = layerCache.get(layer.id);
  if (!force && existing && existing.key === key) return existing;

  if (!layer.strokes?.length) {
    const empty = { key, artwork: { styleId: layer.styleId, layers: [], glowStrength: 0, stats: { ringCount: 0 } }, compiledPaths: [], restBounds: null, genMs: 0 };
    layerCache.set(layer.id, empty);
    return empty;
  }

  const t0 = performance.now();
  const artwork = generateArtwork({
    styleId: layer.styleId,
    strokes: layer.strokes,
    params: layer.params,
    seed: layer.seed,
    symmetry: layer.symmetry,
    overlapMode: layer.overlapMode === 'cutout' ? 'cutout' : 'solid',
    canvasSize: state.canvasSize,
  });
  const genMs = performance.now() - t0;
  const compiledPaths = artwork.layers
    .filter((l) => (l.subpaths?.length || l.d))
    .map((l) => ({
      role: l.role,
      fillRule: l.fillRule || 'evenodd',
      glowStrength: l.glowStrength || 0,
      subpaths: (l.subpaths?.length ? l.subpaths : [{ d: l.d, fillRule: l.fillRule || 'evenodd' }])
        .filter((sp) => sp.d)
        .map((sp) => ({ path: new Path2D(sp.d), fillRule: sp.fillRule || 'evenodd' })),
    }));
  const restBounds = computeRingsBounds(artwork);
  const entry = { key, artwork, compiledPaths, restBounds, genMs };
  layerCache.set(layer.id, entry);
  return entry;
}

function regenerateLayers(onlyLayerId = null) {
  let totalMs = 0;
  let anyContent = false;
  for (const l of state.layers) {
    if (l.type === 'trace') { anyContent = true; continue; }
    if (!onlyLayerId || l.id === onlyLayerId || !layerCache.has(l.id)) {
      const res = compileVectorLayer(l);
      totalMs += res?.genMs || 0;
    }
    if (l.strokes?.length) anyContent = true;
  }
  state.lastGenMs = totalMs;
  emptyHint.classList.toggle('is-hidden', anyContent);
  renderLayerList();
  syncTransformBar();
  updateStatus();
  scheduleRender();
}

function scheduleRegen(onlyLayerId = null) {
  if (regenRaf) return;
  regenRaf = requestAnimationFrame(() => {
    regenRaf = 0;
    regenerateLayers(onlyLayerId);
  });
}

function scheduleRender() {
  if (renderRaf) return;
  renderRaf = requestAnimationFrame(() => {
    renderRaf = 0;
    drawFrame();
  });
}

// ---------- Layer Stack Actions ----------
function addVectorLayer() {
  pushUndoSnapshot();
  const idx = getActiveLayerIndex();
  const layer = makeVectorLayer();
  if (idx >= 0) state.layers.splice(idx + 1, 0, layer);
  else state.layers.push(layer);
  state.activeLayerId = layer.id;
  syncControlsFromActiveLayer();
  regenerateLayers(layer.id);
  showToast(t().toastLayerCreated(layer.name), 1200);
}

async function addTraceLayer() {
  const picked = await pickLocalImage(t().dlgPickTrace);
  if (!picked) return;
  try {
    const imgEl = await loadImageFromDataUrl(picked.dataUrl);
    pushUndoSnapshot();
    const layer = {
      id: nextId('trace'),
      name: picked.name.replace(/\.[^.]+$/, '') || t().traceDefaultName,
      type: 'trace',
      visible: true,
      locked: false,
      opacity: 42,
      blendMode: 'source-over',
      transform: defaultTransform(),
      pivot: { x: state.canvasSize.width * 0.5, y: state.canvasSize.height * 0.5 },
      dataUrl: picked.dataUrl,
      naturalW: imgEl.naturalWidth || imgEl.width,
      naturalH: imgEl.naturalHeight || imgEl.height,
    };
    const idx = getActiveLayerIndex();
    const active = getActiveLayer();
    if (active && active.type === 'vector' && idx >= 0) state.layers.splice(idx, 0, layer);
    else state.layers.push(layer);
    state.activeLayerId = layer.id;
    syncControlsFromActiveLayer();
    setTool('transform');
    regenerateLayers();
    showToast(t().toastTraceAdded, 2200);
  } catch (err) {
    showToast(t().toastError(err.message), 3000);
  }
}

function duplicateActiveLayer() {
  const active = getActiveLayer();
  const idx = getActiveLayerIndex();
  if (!active || idx < 0) return;
  pushUndoSnapshot();
  const copy = cloneLayerData(active);
  copy.id = nextId(active.type === 'trace' ? 'trace' : 'vec');
  copy.name = `${active.name} ${t().copySuffix}`;
  copy.locked = false;
  copy.transform.tx += 18;
  copy.transform.ty += 18;
  state.layers.splice(idx + 1, 0, copy);
  state.activeLayerId = copy.id;
  syncControlsFromActiveLayer();
  regenerateLayers(copy.id);
}

function mergeDownActiveLayer() {
  const idx = getActiveLayerIndex();
  if (idx <= 0) return;
  const upper = state.layers[idx];
  const lower = state.layers[idx - 1];
  if (upper.type !== 'vector' || lower.type !== 'vector') {
    showToast(t().toastMergeNeedVec, 1800);
    return;
  }
  if (upper.locked || lower.locked) { showToast(t().toastUnlockFirst, 1800); return; }
  pushUndoSnapshot();
  // Bake upper transformed strokes into lower's local coordinate space cleanly
  const upperPivot = upper.pivot || (getLayerRestBox(upper) ? { x: getLayerRestBox(upper).cx, y: getLayerRestBox(upper).cy } : { x: state.canvasSize.width * 0.5, y: state.canvasSize.height * 0.5 });
  const baked = upper.strokes.map((s) => ({
    ...s,
    id: nextId('m'),
    points: s.points.map((pt) => {
      const wp = localToWorld(pt, upperPivot, upper.transform);
      const lp = worldToLayerLocal({ x: wp.x, y: wp.y, p: pt.p }, lower);
      return { x: lp.x, y: lp.y, p: pt.p };
    }),
  }));
  lower.strokes = [...lower.strokes, ...baked];
  state.layers.splice(idx, 1);
  layerCache.delete(upper.id);
  state.activeLayerId = lower.id;
  syncControlsFromActiveLayer();
  regenerateLayers(lower.id);
  showToast(t().toastMergedInto(lower.name), 1400);
}

function moveActiveLayer(delta) {
  const idx = getActiveLayerIndex();
  if (idx < 0) return;
  const target = idx + delta;
  if (target < 0 || target >= state.layers.length) return;
  pushUndoSnapshot();
  const [moved] = state.layers.splice(idx, 1);
  state.layers.splice(target, 0, moved);
  renderLayerList();
  scheduleRender();
}

function deleteActiveLayer() {
  const idx = getActiveLayerIndex();
  if (idx < 0) return;
  if (state.layers.length === 1) {
    const only = state.layers[0];
    if (only.type === 'vector' && !only.strokes.length) return;
    pushUndoSnapshot();
    layerCache.delete(only.id);
    state.layers = [makeVectorLayer({ _num: 1 })];
    state.activeLayerId = state.layers[0].id;
    syncControlsFromActiveLayer();
    regenerateLayers();
    return;
  }
  pushUndoSnapshot();
  const [removed] = state.layers.splice(idx, 1);
  layerCache.delete(removed.id);
  state.activeLayerId = state.layers[Math.min(idx, state.layers.length - 1)].id;
  syncControlsFromActiveLayer();
  regenerateLayers();
}

function reorderLayer(fromId, toId) {
  if (fromId === toId) return;
  const fromIdx = state.layers.findIndex((l) => l.id === fromId);
  const toIdx = state.layers.findIndex((l) => l.id === toId);
  if (fromIdx < 0 || toIdx < 0) return;
  pushUndoSnapshot();
  const [moved] = state.layers.splice(fromIdx, 1);
  state.layers.splice(toIdx, 0, moved);
  renderLayerList();
  scheduleRender();
}

function buildLayerThumbHtml(layer, pal) {
  if (layer.type === 'trace') return `<div class="layer-thumb is-checker"><img src="${layer.dataUrl}" alt=""></div>`;
  const entry = layerCache.get(layer.id);
  if (!entry || !entry.artwork?.layers?.length) return `<div class="layer-thumb is-checker"></div>`;
  const fg = effectiveLayerColor(layer, pal);
  const paths = entry.artwork.layers
    .filter((l) => l.role !== 'glow' && (l.subpaths?.length || l.d))
    .flatMap((l) => (l.subpaths?.length ? l.subpaths : [{ d: l.d, fillRule: l.fillRule || 'evenodd' }]))
    .map((sp) => `<path d="${sp.d}" fill="${fg}" fill-rule="${sp.fillRule || 'evenodd'}"/>`)
    .join('');
  return `<div class="layer-thumb" style="background:${pal.bg}"><svg viewBox="0 0 ${state.canvasSize.width} ${state.canvasSize.height}" preserveAspectRatio="xMidYMid meet">${paths}</svg></div>`;
}

function startInlineRename(nameEl, layer) {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'layer-name-input';
  input.value = layer.name;
  nameEl.replaceWith(input);
  input.focus();
  input.select();
  const finish = (save) => {
    if (save && input.value.trim() && input.value.trim() !== layer.name) {
      layer.name = input.value.trim();
      markDirty();
    }
    renderLayerList();
    syncTransformBar();
    updateStatus();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true), { once: true });
}

function renderLayerList() {
  const pal = resolvePalette(state.colorMode, state.customBg, state.customFg);
  layerListEl.innerHTML = '';
  for (let i = state.layers.length - 1; i >= 0; i--) {
    const layer = state.layers[i];
    const isSel = layer.id === state.activeLayerId;
    const li = document.createElement('li');
    li.className = `layer-item${isSel ? ' is-selected' : ''}${layer.visible ? '' : ' is-hidden-layer'}`;
    li.dataset.layerId = layer.id;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(isSel));
    li.draggable = true;

    const dotHtml = layer.type === 'vector' && layer.color ? `<span class="layer-color-dot" style="background:${layer.color}"></span>` : '';
    const styleLoc = t().styles[layer.styleId] || { short: getStyle(layer.styleId).shortName };
    const subLabel =
      layer.type === 'trace'
        ? `${t().layerTraceSub} · ${Math.round(layer.opacity)}%`
        : `${dotHtml}<span>${styleLoc.short} · ${layer.strokes.length} ${t().layerStrokesUnit}</span>`;

    li.innerHTML = `
      <button class="layer-eye${layer.visible ? '' : ' is-off'}" title="${layer.visible ? t().layerHideTip : t().layerShowTip}" aria-label="${layer.visible ? t().layerHideTip : t().layerShowTip}">${layer.visible ? ICONS.eye : ICONS.eyeOff}</button>
      ${buildLayerThumbHtml(layer, pal)}
      <div class="layer-meta">
        <span class="layer-name" title="${t().layerRenameTip}">${layer.name}</span>
        <span class="layer-sub">${subLabel}</span>
      </div>
      <button class="layer-lock${layer.locked ? ' is-locked' : ''}" title="${layer.locked ? t().layerUnlockTip : t().layerLockTip}" aria-label="${layer.locked ? t().layerUnlockTip : t().layerLockTip}">${layer.locked ? ICONS.lock : ICONS.unlock}</button>
    `;

    li.addEventListener('click', (e) => {
      if (e.target.closest('.layer-eye') || e.target.closest('.layer-lock') || e.target.tagName === 'INPUT') return;
      state.activeLayerId = layer.id;
      syncControlsFromActiveLayer();
      renderLayerList();
      updateStatus();
      scheduleRender();
    });
    li.querySelector('.layer-eye').addEventListener('click', (e) => {
      e.stopPropagation();
      layer.visible = !layer.visible;
      markDirty();
      renderLayerList();
      scheduleRender();
    });
    li.querySelector('.layer-lock').addEventListener('click', (e) => {
      e.stopPropagation();
      layer.locked = !layer.locked;
      markDirty();
      renderLayerList();
      updateStatus();
    });
    const nameSpan = li.querySelector('.layer-name');
    nameSpan.addEventListener('dblclick', (e) => { e.stopPropagation(); startInlineRename(nameSpan, layer); });

    li.addEventListener('dragstart', (e) => {
      e.stopPropagation();
      state.dragLayerId = layer.id;
      e.dataTransfer.effectAllowed = 'move';
    });
    li.addEventListener('dragover', (e) => {
      if (!state.dragLayerId) return;
      e.preventDefault();
      e.stopPropagation();
      if (state.dragLayerId !== layer.id) li.classList.add('is-drag-over');
    });
    li.addEventListener('dragleave', () => li.classList.remove('is-drag-over'));
    li.addEventListener('drop', (e) => {
      if (!state.dragLayerId) return;
      e.preventDefault();
      e.stopPropagation();
      li.classList.remove('is-drag-over');
      reorderLayer(state.dragLayerId, layer.id);
      state.dragLayerId = null;
    });
    li.addEventListener('dragend', (e) => {
      e.stopPropagation();
      state.dragLayerId = null;
      layerListEl.querySelectorAll('.is-drag-over').forEach((el) => el.classList.remove('is-drag-over'));
    });

    layerListEl.appendChild(li);
  }

  const idx = getActiveLayerIndex();
  const active = getActiveLayer();
  btnLayerUp.disabled = idx < 0 || idx >= state.layers.length - 1;
  btnLayerDown.disabled = idx <= 0;
  btnLayerMerge.disabled = idx <= 0 || !active || active.type !== 'vector' || state.layers[idx - 1].type !== 'vector';
}

// ---------- Viewport Camera ----------
function resizeCanvas() {
  const rect = canvasStage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  scheduleRender();
}

function fitView() {
  const rect = canvasStage.getBoundingClientRect();
  let padLeft, padRight, padTop, padBottom;
  if (isCompactViewport()) {
    padLeft = 14;
    padRight = 14;
    padTop = state.tool === 'transform' ? 58 : 16;
    padBottom = 80;
  } else {
    const hasLeftCards = !state.panelCollapsed && dockLayout.left.length > 0;
    const hasRightCards = !state.panelCollapsed && dockLayout.right.length > 0;
    const toolPad = 88;
    const cardPad = 282;
    padLeft = (dockLayout.toolSide === 'left' ? toolPad : 22) + (hasLeftCards ? cardPad : 0);
    padRight = (dockLayout.toolSide === 'right' ? toolPad : 22) + (hasRightCards ? cardPad : 0);
    padTop = 68;
    padBottom = 34;
  }
  const availW = Math.max(120, rect.width - padLeft - padRight);
  const availH = Math.max(120, rect.height - padTop - padBottom);
  const zx = availW / state.canvasSize.width;
  const zy = availH / state.canvasSize.height;
  const zoom = clamp(Math.min(zx, zy), 0.08, 2.5);
  state.view.zoom = zoom;
  state.view.offsetX = padLeft + (availW - state.canvasSize.width * zoom) * 0.5;
  state.view.offsetY = padTop + (availH - state.canvasSize.height * zoom) * 0.5;
  updateStatus();
  scheduleRender();
}

function zoomBy(factor, pivotClientX, pivotClientY) {
  const rect = canvasStage.getBoundingClientRect();
  const px = pivotClientX !== undefined ? pivotClientX - rect.left : rect.width * 0.5;
  const py = pivotClientY !== undefined ? pivotClientY - rect.top : rect.height * 0.5;
  const oldZ = state.view.zoom;
  const newZ = clamp(oldZ * factor, 0.2, 6.0);
  state.view.offsetX = px - ((px - state.view.offsetX) / oldZ) * newZ;
  state.view.offsetY = py - ((py - state.view.offsetY) / oldZ) * newZ;
  state.view.zoom = newZ;
  updateStatus();
  scheduleRender();
}

function clientToWorld(clientX, clientY) {
  const rect = canvasStage.getBoundingClientRect();
  return {
    x: (clientX - rect.left - state.view.offsetX) / state.view.zoom,
    y: (clientY - rect.top - state.view.offsetY) / state.view.zoom,
  };
}

// ---------- Rendering ----------
function drawSymmetryGuides(w, h, sym) {
  if (!sym || sym === 'none') return;
  const cx = w * 0.5, cy = h * 0.5;
  const pal = resolvePalette(state.colorMode, state.customBg, state.customFg);
  ctx.save();
  ctx.strokeStyle = pal.isLightBg ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 1 / state.view.zoom;
  ctx.setLineDash([6 / state.view.zoom, 6 / state.view.zoom]);
  const axis = (ang) => {
    const r = Math.hypot(w, h);
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(ang) * r, cy - Math.sin(ang) * r);
    ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
    ctx.stroke();
  };
  if (sym === 'vertical' || sym === 'quad') axis(Math.PI / 2);
  if (sym === 'horizontal' || sym === 'quad') axis(0);
  if (sym.startsWith('radial-')) {
    const n = parseInt(sym.split('-')[1], 10) || 4;
    for (let i = 0; i < n; i++) axis((i * Math.PI) / n);
  }
  ctx.restore();
}

function drawPolyline(pts, color, width, dashed = false) {
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width / state.view.zoom;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (dashed) ctx.setLineDash([5 / state.view.zoom, 5 / state.view.zoom]);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.restore();
}

function mirrorDraftCopies(pts, sym) {
  const cx = state.canvasSize.width * 0.5, cy = state.canvasSize.height * 0.5;
  if (!sym || sym === 'none') return [pts];
  const mV = (a) => a.map((p) => ({ x: 2 * cx - p.x, y: p.y }));
  const mH = (a) => a.map((p) => ({ x: p.x, y: 2 * cy - p.y }));
  if (sym === 'vertical') return [pts, mV(pts)];
  if (sym === 'horizontal') return [pts, mH(pts)];
  if (sym === 'quad') return [pts, mV(pts), mH(pts), mH(mV(pts))];
  if (sym.startsWith('radial-')) {
    const n = parseInt(sym.split('-')[1], 10) || 4;
    return Array.from({ length: n }, (_, i) => {
      const a = (i * Math.PI * 2) / n;
      const c = Math.cos(a), s = Math.sin(a);
      return pts.map((p) => ({
        x: cx + (p.x - cx) * c - (p.y - cy) * s,
        y: cy + (p.x - cx) * s + (p.y - cy) * c,
      }));
    });
  }
  return [pts];
}

function drawTransformGizmo(layer) {
  const h = getTransformHandles(layer);
  if (!h) return;
  const invZ = 1 / state.view.zoom;

  ctx.save();
  // Bounding box outline
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.4 * invZ;
  ctx.beginPath();
  ctx.moveTo(h.corners[0].x, h.corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(h.corners[i].x, h.corners[i].y);
  ctx.closePath();
  ctx.stroke();

  // Rotation stem & circular handle
  ctx.beginPath();
  ctx.moveTo(h.edges[0].x, h.edges[0].y);
  ctx.lineTo(h.rotHandle.x, h.rotHandle.y);
  ctx.stroke();

  // Center pivot crosshair
  const pr = 4 * invZ;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
  ctx.beginPath();
  ctx.moveTo(h.center.x - pr, h.center.y);
  ctx.lineTo(h.center.x + pr, h.center.y);
  ctx.moveTo(h.center.x, h.center.y - pr);
  ctx.lineTo(h.center.x, h.center.y + pr);
  ctx.stroke();

  // 4 corner scale squares + 4 edge stretch squares
  const hs = 5 * invZ;
  ctx.fillStyle = state.theme === 'light' ? '#ffffff' : '#0b0e14';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.8 * invZ;
  for (const pt of [...h.corners, ...h.edges]) {
    ctx.fillRect(pt.x - hs, pt.y - hs, hs * 2, hs * 2);
    ctx.strokeRect(pt.x - hs, pt.y - hs, hs * 2, hs * 2);
  }
  // Rotation circle handle
  ctx.beginPath();
  ctx.arc(h.rotHandle.x, h.rotHandle.y, 5.5 * invZ, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFrame() {
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.width / dpr;
  const cssH = canvas.height / dpr;
  const pal = resolvePalette(state.colorMode, state.customBg, state.customFg);
  const { width: aw, height: ah } = state.canvasSize;
  const active = getActiveLayer();

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  ctx.translate(state.view.offsetX, state.view.offsetY);
  ctx.scale(state.view.zoom, state.view.zoom);

  ctx.save();
  ctx.shadowColor = state.theme === 'light' ? 'rgba(15, 23, 42, 0.2)' : 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, aw, ah);
  ctx.restore();

  ctx.strokeStyle = pal.isLightBg ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1 / state.view.zoom;
  ctx.strokeRect(0, 0, aw, ah);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, aw, ah);
  ctx.clip();

  // Architectural studio guide grid & crosshair (on-screen only, never exported)
  if (state.showGrid) {
    ctx.save();
    const invZ = 1 / state.view.zoom;
    ctx.lineWidth = invZ;
    ctx.strokeStyle = pal.isLightBg ? 'rgba(30, 58, 102, 0.08)' : 'rgba(120, 152, 196, 0.08)';
    const cols = 8;
    const rows = 6;
    ctx.beginPath();
    for (let i = 1; i < cols; i++) {
      const gx = (aw * i) / cols;
      ctx.moveTo(gx, 0); ctx.lineTo(gx, ah);
    }
    for (let j = 1; j < rows; j++) {
      const gy = (ah * j) / rows;
      ctx.moveTo(0, gy); ctx.lineTo(aw, gy);
    }
    ctx.stroke();

    // Subtle center crosshair matching the studio reference aesthetic
    ctx.strokeStyle = pal.isLightBg ? 'rgba(30, 58, 102, 0.16)' : 'rgba(130, 168, 218, 0.18)';
    ctx.beginPath();
    ctx.moveTo(aw * 0.5, 0); ctx.lineTo(aw * 0.5, ah);
    ctx.moveTo(0, ah * 0.5); ctx.lineTo(aw, ah * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Render Photoshop-style stack bottom-to-top
  for (const layer of state.layers) {
    if (!layer.visible) continue;
    const alpha = clamp((layer.opacity ?? 100) / 100, 0, 1);
    if (alpha <= 0.002) continue;

    if (layer.type === 'trace') {
      const box = getLayerRestBox(layer);
      if (!box) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = layer.blendMode || 'source-over';
      applyLayerTransform(ctx, { x: box.cx, y: box.cy }, layer.transform);
      ctx.drawImage(box.imgEl, box.minX, box.minY, box.width, box.height);
      ctx.restore();
      continue;
    }

    const entry = layerCache.get(layer.id);
    if (!entry || !entry.compiledPaths.length) continue;
    const fg = effectiveLayerColor(layer, pal);
    const allowGlow = !pal.isStencil && !pal.isLightBg && (entry.artwork.glowStrength || 0) > 0.04;
    const pivot = layer.pivot || (entry.restBounds ? { x: entry.restBounds.cx, y: entry.restBounds.cy } : null);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = pal.isStencil ? 'source-over' : (layer.blendMode || 'source-over');
    if (pivot) applyLayerTransform(ctx, pivot, layer.transform);
    for (const p of entry.compiledPaths) {
      if (p.role === 'glow') {
        if (!allowGlow) continue;
        ctx.save();
        ctx.fillStyle = fg;
        ctx.globalAlpha = alpha * Math.min(0.64, p.glowStrength * 0.72);
        ctx.shadowColor = fg;
        ctx.shadowBlur = p.glowStrength * 20;
        for (const sp of p.subpaths) ctx.fill(sp.path, sp.fillRule);
        ctx.restore();
      } else {
        ctx.fillStyle = fg;
        for (const sp of p.subpaths) ctx.fill(sp.path, sp.fillRule);
      }
    }
    ctx.restore();
  }

  // Active layer symmetry guide (in its transformed frame!)
  if (active?.type === 'vector') {
    const b = getLayerRestBox(active);
    ctx.save();
    const piv = active.pivot || (b ? { x: b.cx, y: b.cy } : { x: aw * 0.5, y: ah * 0.5 });
    applyLayerTransform(ctx, piv, active.transform);
    drawSymmetryGuides(aw, ah, active.symmetry);
    ctx.restore();
  }

  // Original sketch overlay
  if (state.showSketch || state.tool === 'eraser') {
    for (const layer of state.layers) {
      if (!layer.visible || layer.type !== 'vector') continue;
      const isAct = layer.id === state.activeLayerId;
      const b = getLayerRestBox(layer);
      const piv = layer.pivot || (b ? { x: b.cx, y: b.cy } : null);
      ctx.save();
      if (piv) applyLayerTransform(ctx, piv, layer.transform);
      for (const s of layer.strokes) {
        const isHovered = state.tool === 'eraser' && isAct && state.hoverEraserId === s.id;
        drawPolyline(
          s.points,
          isHovered ? 'rgba(248, 113, 113, 0.95)' : isAct ? 'rgba(72, 182, 255, 0.65)' : 'rgba(72, 182, 255, 0.25)',
          isHovered ? 3.2 : 1.6,
          !isHovered,
        );
      }
      ctx.restore();
    }
  }

  // Live drawing previews (in active layer's transformed frame using its actual line color!)
  if (active?.type === 'vector') {
    const previewColor = effectiveLayerColor(active, pal);
    const b = getLayerRestBox(active);
    const piv = active.pivot || (b ? { x: b.cx, y: b.cy } : null);
    if (state.activeStroke && state.activeStroke.points.length >= 2) {
      ctx.save();
      if (piv) applyLayerTransform(ctx, piv, active.transform);
      ctx.globalAlpha = 0.8;
      for (const copy of mirrorDraftCopies(state.activeStroke.points, active.symmetry)) drawPolyline(copy, previewColor, 2.2, false);
      ctx.restore();
    }
    if (state.curveDraft) {
      const { p0, p2, ctrl, stage } = state.curveDraft;
      const pts = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28, u = 1 - t;
        pts.push({ x: u * u * p0.x + 2 * u * t * ctrl.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * ctrl.y + t * t * p2.y });
      }
      ctx.save();
      if (piv) applyLayerTransform(ctx, piv, active.transform);
      ctx.globalAlpha = 0.85;
      for (const copy of mirrorDraftCopies(pts, active.symmetry)) drawPolyline(copy, previewColor, 2.2, false);
      if (stage === 'bend') {
        ctx.strokeStyle = 'rgba(56,189,248,0.6)';
        ctx.lineWidth = 1 / state.view.zoom;
        ctx.setLineDash([4 / state.view.zoom, 4 / state.view.zoom]);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(ctrl.x, ctrl.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(ctrl.x, ctrl.y, 4.5 / state.view.zoom, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  ctx.restore(); // end artboard clip

  // Draw Photoshop Free Transform gizmo UNCLIPPED so handles remain easy to grab outside edges!
  if (state.tool === 'transform' && active && active.visible) {
    drawTransformGizmo(active);
  }

  ctx.restore();
}

// ---------- Hit Testing & Unified Transform Pointer Logic ----------
function distToSegment(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-4) return vec.dist(p, a);
  const t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / len2, 0, 1);
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

function findStrokeNear(layer, localPt, thresholdPx = 18) {
  if (!layer || layer.type !== 'vector') return null;
  const scaleAvg = Math.max(0.2, (Math.abs(layer.transform?.scaleX ?? 1) + Math.abs(layer.transform?.scaleY ?? 1)) * 0.5);
  const thresh = thresholdPx / (Math.min(1.5, state.view.zoom) * scaleAvg);
  let bestId = null, bestD = thresh;
  for (let i = layer.strokes.length - 1; i >= 0; i--) {
    const s = layer.strokes[i];
    for (let j = 1; j < s.points.length; j++) {
      const d = distToSegment(localPt, s.points[j - 1], s.points[j]);
      if (d < bestD) { bestD = d; bestId = s.id; }
    }
  }
  return bestId;
}

function extractLocalPoints(e, layer) {
  const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
  return events.map((ev) => {
    const wp = clientToWorld(ev.clientX, ev.clientY);
    const lp = worldToLayerLocal(wp, layer);
    const pressure = ev.pointerType === 'pen' && ev.pressure > 0 ? clamp(ev.pressure, 0.12, 1.0) : 0.58;
    return { x: lp.x, y: lp.y, p: pressure };
  });
}

// Two-finger pinch-to-zoom & pan support for touchscreens (phones & tablets)
const activeTouchPts = new Map();
let pinchGesture = null;

function readTwoTouches() {
  const pts = Array.from(activeTouchPts.values());
  if (pts.length < 2) return null;
  const [a, b] = pts;
  return {
    dist: Math.max(12, Math.hypot(b.x - a.x, b.y - a.y)),
    midX: (a.x + b.x) * 0.5,
    midY: (a.y + b.y) * 0.5,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') {
    activeTouchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouchPts.size >= 2) {
      const two = readTwoTouches();
      if (two) {
        state.activeStroke = null;
        state.xformDrag = null;
        pinchGesture = {
          startDist: two.dist,
          startZoom: state.view.zoom,
          startMidX: two.midX,
          startMidY: two.midY,
          startOffsetX: state.view.offsetX,
          startOffsetY: state.view.offsetY,
        };
      }
      return;
    }
  }
  if (e.button === 1 || (e.button === 0 && state.spaceDown)) {
    state.panning = { startX: e.clientX, startY: e.clientY, origOX: state.view.offsetX, origOY: state.view.offsetY };
    canvasStage.classList.add('is-panning');
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  if (e.button !== 0) return;

  const wp = clientToWorld(e.clientX, e.clientY);
  const active = getActiveLayer();
  if (!active) return;

  // Unified Photoshop Free Transform tool (works on ANY vector OR trace layer!)
  if (state.tool === 'transform') {
    if (active.locked) { showToast(t().toastLayerLockedNamed(active.name)); return; }
    const h = getTransformHandles(active);
    if (!h) { showToast(t().toastLayerEmpty); return; }
    const hitR = 13 / state.view.zoom;

    if (vec.dist(wp, h.rotHandle) <= hitR) {
      pushUndoSnapshot();
      ensureLayerPivot(active);
      state.xformDrag = {
        mode: 'rotate',
        layer: active,
        center: h.center,
        startAng: Math.atan2(wp.y - h.center.y, wp.x - h.center.x),
        origRot: active.transform.rotation || 0,
      };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    const cornerHit = h.corners.find((c) => vec.dist(wp, c) <= hitR);
    if (cornerHit) {
      pushUndoSnapshot();
      ensureLayerPivot(active);
      state.xformDrag = {
        mode: 'scale-corner',
        layer: active,
        center: h.center,
        startWorld: wp,
        origDist: Math.max(8, vec.dist(wp, h.center)),
        origSX: active.transform.scaleX ?? 1,
        origSY: active.transform.scaleY ?? 1,
        origRotRad: ((active.transform.rotation || 0) * Math.PI) / 180,
      };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    const edgeHit = h.edges.find((ed) => vec.dist(wp, ed) <= hitR);
    if (edgeHit) {
      pushUndoSnapshot();
      ensureLayerPivot(active);
      state.xformDrag = {
        mode: edgeHit.id === 'e' || edgeHit.id === 'w' ? 'scale-x' : 'scale-y',
        layer: active,
        center: h.center,
        origSX: active.transform.scaleX ?? 1,
        origSY: active.transform.scaleY ?? 1,
        origRestW: Math.max(12, h.rest.width * 0.5),
        origRestH: Math.max(12, h.rest.height * 0.5),
        origRotRad: ((active.transform.rotation || 0) * Math.PI) / 180,
      };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    if (pointInPolygon(wp, h.corners)) {
      pushUndoSnapshot();
      ensureLayerPivot(active);
      state.xformDrag = {
        mode: 'move',
        layer: active,
        startWorld: wp,
        origTX: active.transform.tx || 0,
        origTY: active.transform.ty || 0,
      };
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    return;
  }

  // Drawing / erasing requires an unlocked vector layer
  if (active.type !== 'vector') {
    showToast(t().toastPickVector);
    return;
  }
  if (active.locked) { showToast(t().toastLayerLockedNamed(active.name)); return; }

  const lp = worldToLayerLocal(wp, active);
  const p = e.pointerType === 'pen' && e.pressure > 0 ? clamp(e.pressure, 0.12, 1.0) : 0.58;

  if (state.tool === 'eraser') {
    state.eraserDirty = false;
    canvas.setPointerCapture(e.pointerId);
    const hit = findStrokeNear(active, lp);
    if (hit) {
      pushUndoSnapshot();
      active.strokes = active.strokes.filter((s) => s.id !== hit);
      state.eraserDirty = true;
      state.hoverEraserId = null;
      scheduleRegen(active.id);
    }
    return;
  }

  if (state.tool === 'curve') {
    if (state.curveDraft && state.curveDraft.stage === 'bend') {
      const { p0, p2, ctrl } = state.curveDraft;
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const t = i / 32, u = 1 - t;
        pts.push({ x: u * u * p0.x + 2 * u * t * ctrl.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * ctrl.y + t * t * p2.y, p: 0.58 });
      }
      pushUndoSnapshot();
      active.strokes.push({ id: nextId('s'), kind: 'curve', points: pts });
      state.curveDraft = null;
      scheduleRegen(active.id);
      return;
    }
    state.curveDraft = { p0: { x: lp.x, y: lp.y }, p2: { x: lp.x, y: lp.y }, ctrl: { x: lp.x, y: lp.y }, stage: 'end' };
    canvas.setPointerCapture(e.pointerId);
    scheduleRender();
    return;
  }

  canvas.setPointerCapture(e.pointerId);
  if (state.tool === 'free') {
    state.activeStroke = { id: nextId('s'), kind: 'free', points: [{ x: lp.x, y: lp.y, p }] };
  } else if (state.tool === 'line') {
    state.activeStroke = { id: nextId('s'), kind: 'line', points: [{ x: lp.x, y: lp.y, p }, { x: lp.x, y: lp.y, p }] };
  }
  scheduleRender();
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && activeTouchPts.has(e.pointerId)) {
    activeTouchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchGesture && activeTouchPts.size >= 2) {
      const two = readTwoTouches();
      if (two) {
        const rect = canvasStage.getBoundingClientRect();
        const newZ = clamp(pinchGesture.startZoom * (two.dist / pinchGesture.startDist), 0.2, 6.0);
        const wx = (pinchGesture.startMidX - rect.left - pinchGesture.startOffsetX) / pinchGesture.startZoom;
        const wy = (pinchGesture.startMidY - rect.top - pinchGesture.startOffsetY) / pinchGesture.startZoom;
        state.view.offsetX = (two.midX - rect.left) - wx * newZ;
        state.view.offsetY = (two.midY - rect.top) - wy * newZ;
        state.view.zoom = newZ;
        updateStatus();
        scheduleRender();
      }
      return;
    }
  }
  if (state.panning) {
    state.view.offsetX = state.panning.origOX + (e.clientX - state.panning.startX);
    state.view.offsetY = state.panning.origOY + (e.clientY - state.panning.startY);
    scheduleRender();
    return;
  }
  const wp = clientToWorld(e.clientX, e.clientY);

  if (state.xformDrag) {
    const d = state.xformDrag;
    const tr = d.layer.transform;
    if (d.mode === 'move') {
      tr.tx = d.origTX + (wp.x - d.startWorld.x);
      tr.ty = d.origTY + (wp.y - d.startWorld.y);
    } else if (d.mode === 'rotate') {
      const ang = Math.atan2(wp.y - d.center.y, wp.x - d.center.x);
      let deg = d.origRot + ((ang - d.startAng) * 180) / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      tr.rotation = deg;
    } else if (d.mode === 'scale-corner') {
      if (e.shiftKey) {
        // Free non-proportional stretch in layer's rotated frame
        const dx = wp.x - d.center.x, dy = wp.y - d.center.y;
        const c = Math.cos(-d.origRotRad), s = Math.sin(-d.origRotRad);
        const sdx = d.startWorld.x - d.center.x, sdy = d.startWorld.y - d.center.y;
        const startRx = Math.max(8, Math.abs(sdx * c - sdy * s));
        const startRy = Math.max(8, Math.abs(sdx * s + sdy * c));
        tr.scaleX = clamp(d.origSX * (Math.abs(dx * c - dy * s) / startRx), 0.08, 6.0);
        tr.scaleY = clamp(d.origSY * (Math.abs(dx * s + dy * c) / startRy), 0.08, 6.0);
      } else {
        const dist = Math.max(6, vec.dist(wp, d.center));
        const ratio = dist / d.origDist;
        tr.scaleX = clamp(d.origSX * ratio, 0.08, 6.0);
        tr.scaleY = clamp(d.origSY * ratio, 0.08, 6.0);
      }
    } else if (d.mode === 'scale-x') {
      const dx = wp.x - d.center.x, dy = wp.y - d.center.y;
      const rx = Math.abs(dx * Math.cos(-d.origRotRad) - dy * Math.sin(-d.origRotRad));
      tr.scaleX = clamp(rx / d.origRestW, 0.08, 6.0);
    } else if (d.mode === 'scale-y') {
      const dx = wp.x - d.center.x, dy = wp.y - d.center.y;
      const ry = Math.abs(dx * Math.sin(-d.origRotRad) + dy * Math.cos(-d.origRotRad));
      tr.scaleY = clamp(ry / d.origRestH, 0.08, 6.0);
    }
    syncTransformBar();
    scheduleRender();
    return;
  }

  const active = getActiveLayer();
  if (!active || active.type !== 'vector') return;
  const lp = worldToLayerLocal(wp, active);

  if (state.tool === 'eraser') {
    const hit = !active.locked ? findStrokeNear(active, lp) : null;
    if (hit !== state.hoverEraserId) { state.hoverEraserId = hit; scheduleRender(); }
    if (e.buttons === 1 && hit) {
      if (!state.eraserDirty) { pushUndoSnapshot(); state.eraserDirty = true; }
      active.strokes = active.strokes.filter((s) => s.id !== hit);
      state.hoverEraserId = null;
      scheduleRegen(active.id);
    }
    return;
  }

  if (state.tool === 'curve' && state.curveDraft) {
    if (state.curveDraft.stage === 'end') {
      state.curveDraft.p2 = { x: lp.x, y: lp.y };
      state.curveDraft.ctrl = vec.lerp(state.curveDraft.p0, state.curveDraft.p2, 0.5);
    } else {
      state.curveDraft.ctrl = { x: lp.x, y: lp.y };
    }
    scheduleRender();
    return;
  }

  if (!state.activeStroke) return;
  if (state.activeStroke.kind === 'free') {
    for (const pt of extractLocalPoints(e, active)) {
      const prev = state.activeStroke.points[state.activeStroke.points.length - 1];
      if (!prev || vec.dist(prev, pt) >= 1.8) state.activeStroke.points.push(pt);
    }
  } else if (state.activeStroke.kind === 'line') {
    state.activeStroke.points[1] = { x: lp.x, y: lp.y, p: 0.58 };
  }
  scheduleRender();
});

function endPointer(e) {
  if (e && e.pointerType === 'touch') {
    activeTouchPts.delete(e.pointerId);
    if (pinchGesture) {
      if (activeTouchPts.size < 2) pinchGesture = null;
      return;
    }
  }
  if (state.panning) { state.panning = null; canvasStage.classList.remove('is-panning'); return; }
  if (state.xformDrag) { state.xformDrag = null; return; }
  if (state.tool === 'curve' && state.curveDraft && state.curveDraft.stage === 'end') {
    if (vec.dist(state.curveDraft.p0, state.curveDraft.p2) < 8) { state.curveDraft = null; scheduleRender(); return; }
    state.curveDraft.stage = 'bend';
    showToast(t().toastCurveBend, 1800);
    scheduleRender();
    return;
  }
  if (state.activeStroke) {
    const s = state.activeStroke;
    state.activeStroke = null;
    const active = getActiveLayer();
    const len = s.points.length >= 2 ? vec.dist(s.points[0], s.points[s.points.length - 1]) : 0;
    if (active?.type === 'vector' && !active.locked && (s.points.length >= 3 || len >= 10)) {
      pushUndoSnapshot();
      active.strokes.push(s);
      scheduleRegen(active.id);
    } else {
      scheduleRender();
    }
  }
  state.eraserDirty = false;
  if (e && canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
}

canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
viewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);
}, { passive: false });

// ---------- Floating Transform Bar Events ----------
tbScale.addEventListener('input', () => {
  const active = getActiveLayer();
  if (!active || active.locked) return;
  const val = clamp((Number(tbScale.value) || 100) / 100, 0.08, 6.0);
  ensureLayerPivot(active);
  active.transform.scaleX = val;
  active.transform.scaleY = val;
  markDirty();
  scheduleRender();
});
tbRot.addEventListener('input', () => {
  const active = getActiveLayer();
  if (!active || active.locked) return;
  ensureLayerPivot(active);
  active.transform.rotation = Number(tbRot.value) || 0;
  markDirty();
  scheduleRender();
});
tbFlipH.addEventListener('click', () => applyTransformAction('flip-h'));
tbFlipV.addEventListener('click', () => applyTransformAction('flip-v'));
tbReset.addEventListener('click', () => applyTransformAction('reset'));
tbDone.addEventListener('click', () => setTool('free'));

// Photoshop-style right-click menu on canvas when Move/Transform tool is active
canvas.addEventListener('contextmenu', (e) => {
  if (state.tool !== 'transform') return;
  e.preventDefault();
  e.stopPropagation();
  openXformMenuAt(e.clientX, e.clientY);
});

xformMenu?.querySelectorAll('[data-xform]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    applyTransformAction(btn.dataset.xform);
  });
});

document.addEventListener('pointerdown', (e) => {
  if (xformMenu && !xformMenu.hidden && !xformMenu.contains(e.target)) {
    closeXformMenu();
  }
});

// ---------- Control Synchronization ----------
function syncSliderVisual(slider) {
  if (!slider) return;
  slider.style.setProperty('--attr-min', slider.min || 0);
  slider.style.setProperty('--attr-max', slider.max || 100);
  slider.style.setProperty('--control-value', slider.value);
}

function setTool(tool) {
  closeXformMenu();
  state.tool = tool;
  state.curveDraft = null;
  state.hoverEraserId = null;
  document.querySelectorAll('[data-tool]').forEach((btn) => {
    const active = btn.dataset.tool === tool;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  canvasStage.classList.toggle('is-eraser', tool === 'eraser');
  canvasStage.classList.toggle('is-transform', tool === 'transform');
  syncTransformBar();
  updateStatus();
  scheduleRender();
}

function setColorMode(mode) {
  state.colorMode = mode;
  document.querySelectorAll('[data-color]').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.color === mode));
  customColorsWrap.hidden = mode !== 'custom';
  const pal = resolvePalette(state.colorMode, state.customBg, state.customFg);
  quickBgColor.value = pal.bg;
  inputBg.value = state.customBg;
  inputFg.value = state.customFg;
  const active = getActiveLayer();
  if (active?.type === 'vector') quickLineColor.value = effectiveLayerColor(active, pal);
  renderLayerList();
  scheduleRender();
}

function setShowSketch(flag) {
  state.showSketch = Boolean(flag);
  btnSketchToggle.setAttribute('aria-pressed', String(state.showSketch));
  btnSketchToggle.classList.toggle('is-toggle-on', state.showSketch);
  scheduleRender();
}

function setShowGrid(flag) {
  state.showGrid = Boolean(flag);
  btnGridToggle.setAttribute('aria-pressed', String(state.showGrid));
  btnGridToggle.classList.toggle('is-toggle-on', state.showGrid);
  scheduleRender();
}

function setSymmetry(sym) {
  const target = ensureVectorTarget();
  if (target.locked) { showToast(t().toastLayerLocked); return; }
  target.symmetry = sym;
  symSelect.value = sym;
  symPopover.querySelectorAll('[data-sym]').forEach((b) => b.classList.toggle('is-active', b.dataset.sym === sym));
  markDirty();
  scheduleRegen(target.id);
}

function setOverlapMode(mode) {
  const target = ensureVectorTarget();
  if (target.locked) { showToast(t().toastLayerLocked); return; }
  const clean = mode === 'cutout' ? 'cutout' : 'solid';
  target.overlapMode = clean;
  overlapSeg?.querySelectorAll('[data-overlap]').forEach((b) => b.classList.toggle('is-active', b.dataset.overlap === clean));
  markDirty();
  scheduleRegen(target.id);
}

function togglePanels() {
  if (isCompactViewport()) {
    if (mobilePanelsDialog?.open) closePanelsDrawer();
    else openPanelsDrawer();
    return;
  }
  state.panelCollapsed = !state.panelCollapsed;
  shell.classList.toggle('panel-collapsed', state.panelCollapsed);
  setTimeout(() => { resizeCanvas(); fitView(); }, 30);
}

function resetNewProject() {
  pushUndoSnapshot();
  layerCache.clear();
  state.layers = [makeVectorLayer({ _num: 1 })];
  state.activeLayerId = state.layers[0].id;
  state.currentFilePath = null;
  state.isDirty = false;
  updateWindowTitle();
  syncControlsFromActiveLayer();
  fitView();
  regenerateLayers();
  showToast(t().toastNewCanvas, 1200);
}

function syncControlsFromActiveLayer() {
  const active = getActiveLayer();
  if (!active) return;

  layerBlendEl.value = active.blendMode || 'source-over';
  layerOpacityEl.value = Math.round(active.opacity ?? 100);
  valLayerOpacityEl.textContent = `${Math.round(active.opacity ?? 100)}%`;
  syncSliderVisual(layerOpacityEl);

  const pal = resolvePalette(state.colorMode, state.customBg, state.customFg);
  if (active.type === 'vector') {
    adjustTargetLabel.textContent = active.name;
    adjustTargetLabel.title = `${t().cardStyle} · ${active.name}`;
    quickLineColor.value = effectiveLayerColor(active, pal);
    document.querySelectorAll('.style-card').forEach((c) => c.classList.toggle('is-active', c.dataset.styleId === active.styleId));
    symSelect.value = active.symmetry || 'none';
    symPopover.querySelectorAll('[data-sym]').forEach((b) => b.classList.toggle('is-active', b.dataset.sym === (active.symmetry || 'none')));
    const om = active.overlapMode === 'cutout' ? 'cutout' : 'solid';
    overlapSeg?.querySelectorAll('[data-overlap]').forEach((b) => b.classList.toggle('is-active', b.dataset.overlap === om));
    for (const key of Object.keys(DEFAULT_PARAMS)) {
      const slider = document.getElementById(`param-${key}`);
      const out = document.getElementById(`val-${key}`);
      const val = Math.round(active.params[key] ?? DEFAULT_PARAMS[key]);
      if (slider) { slider.value = val; syncSliderVisual(slider); }
      if (out) out.textContent = String(val);
    }
  } else {
    adjustTargetLabel.textContent = t().styleCalcLabel;
  }

  quickBgColor.value = pal.bg;
  inputFg.value = state.customFg;
  inputBg.value = state.customBg;
  syncTransformBar();
  updateStatus();
}

function updateStatus() {
  const active = getActiveLayer();
  statusTool.textContent = toolDisplayName(state.tool);
  statusLayer.textContent = active ? `${active.name}${active.locked ? ' 🔒' : ''}` : '—';
  statusRes.textContent = `${t().canvasWord} ${state.canvasSize.width}×${state.canvasSize.height}`;
  statusZoom.textContent = `${Math.round(state.view.zoom * 100)}%`;
  const totalRings = state.layers.reduce((sum, l) => sum + (l.type === 'vector' && l.visible ? (layerCache.get(l.id)?.artwork?.stats?.ringCount || 0) : 0), 0);
  statusPerf.textContent = totalRings ? `${state.lastGenMs.toFixed(0)} ms · ${totalRings} ${t().contoursUnit}` : '—';
}

function refreshStyleCardsText() {
  document.querySelectorAll('.style-card').forEach((btn) => {
    const id = btn.dataset.styleId;
    const loc = t().styles[id];
    if (!loc) return;
    btn.title = loc.desc;
    const nameSpan = btn.querySelector('.style-card-meta span:first-child');
    if (nameSpan) nameSpan.textContent = loc.short;
  });
}

function populateIconsAndStyles() {
  document.querySelectorAll('[data-ico]').forEach((el) => {
    const key = el.dataset.ico;
    if (ICONS[key]) el.innerHTML = ICONS[key];
  });
  btnSettings.innerHTML = ICONS.settings;
  if (btnDrawerToggle) btnDrawerToggle.innerHTML = ICONS.panel;
  if (kbdNewEl) kbdNewEl.textContent = isDesktop ? 'Ctrl+N' : 'Alt+N';
  if (helpKbdTEl) helpKbdTEl.textContent = isDesktop ? 'T / Ctrl+T' : 'T';
  btnUndo.innerHTML = ICONS.undo;
  btnRedo.innerHTML = ICONS.redo;
  btnClear.innerHTML = ICONS.clear;
  btnZoomFit.innerHTML = ICONS.zoomFit;
  document.getElementById('icon-vary').innerHTML = ICONS.vary;
  document.querySelectorAll('.card-chev').forEach((c) => { c.innerHTML = ICONS.chevron; });

  tbFlipH.innerHTML = ICONS.flipH;
  tbFlipV.innerHTML = ICONS.flipV;
  tbReset.innerHTML = ICONS.reset;

  btnLayerAdd.innerHTML = ICONS.plus;
  btnLayerTrace.innerHTML = ICONS.trace;
  btnLayerDup.innerHTML = ICONS.duplicate;
  btnLayerMerge.innerHTML = ICONS.mergeDown;
  btnLayerUp.innerHTML = ICONS.arrowUp;
  btnLayerDown.innerHTML = ICONS.arrowDown;
  btnLayerDel.innerHTML = ICONS.trash;

  const grid = document.getElementById('style-grid');
  grid.innerHTML = '';
  for (const s of STYLES) {
    const loc = t().styles[s.id] || { short: s.shortName, desc: s.description };
    const btn = document.createElement('button');
    btn.className = 'style-card';
    btn.dataset.styleId = s.id;
    btn.title = loc.desc;
    btn.innerHTML = `
      <div class="style-thumb">${buildStyleThumbnailSvg(s.id)}</div>
      <div class="style-card-meta"><span>${loc.short}</span><span class="style-num">${s.index}</span></div>
    `;
    btn.addEventListener('click', () => {
      const target = ensureVectorTarget();
      if (target.locked) { showToast(t().toastLayerLocked); return; }
      target.styleId = s.id;
      document.querySelectorAll('.style-card').forEach((c) => c.classList.toggle('is-active', c.dataset.styleId === s.id));
      markDirty();
      scheduleRegen(target.id);
    });
    grid.appendChild(btn);
  }
}

// ---------- Wire Controls ----------
document.querySelectorAll('[data-tool]').forEach((btn) => btn.addEventListener('click', () => setTool(btn.dataset.tool)));
btnUndo.addEventListener('click', undo);
btnRedo.addEventListener('click', redo);
btnClear.addEventListener('click', () => {
  const active = getActiveLayer();
  if (!active || active.type !== 'vector' || !active.strokes.length) return;
  if (active.locked) { showToast(t().toastLayerLocked); return; }
  pushUndoSnapshot();
  active.strokes = [];
  active.pivot = null;
  active.transform = defaultTransform();
  scheduleRegen(active.id);
  showToast(t().toastLayerCleared(active.name), 1200);
});
btnZoomFit.addEventListener('click', fitView);
btnSketchToggle.addEventListener('click', () => setShowSketch(!state.showSketch));
btnGridToggle.addEventListener('click', () => setShowGrid(!state.showGrid));
btnSymDock.addEventListener('click', (e) => {
  e.stopPropagation();
  closeAllMenus();
  const nextHidden = !symPopover.hidden;
  symPopover.hidden = nextHidden;
  btnSymDock.setAttribute('aria-expanded', String(!nextHidden));
});
symPopover.querySelectorAll('[data-sym]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setSymmetry(btn.dataset.sym);
    symPopover.hidden = true;
    btnSymDock.setAttribute('aria-expanded', 'false');
  });
});
symSelect.addEventListener('change', () => setSymmetry(symSelect.value));
overlapSeg?.querySelectorAll('[data-overlap]').forEach((btn) => {
  btn.addEventListener('click', () => setOverlapMode(btn.dataset.overlap));
});

// Resolution selector & custom W×H apply
selResPreset.addEventListener('change', () => {
  const val = selResPreset.value;
  if (val === 'custom') { inpResW.focus(); inpResW.select(); return; }
  const [wStr, hStr] = val.split('x');
  applyCanvasResolution(parseInt(wStr, 10), parseInt(hStr, 10));
});
btnApplyRes.addEventListener('click', () => applyCanvasResolution(inpResW.value, inpResH.value));
[inpResW, inpResH].forEach((inp) => {
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyCanvasResolution(inpResW.value, inpResH.value); }
  });
});

// Color pickers: Per-layer brush/line color + Global canvas background
quickLineColor.addEventListener('input', () => {
  const target = ensureVectorTarget();
  if (target.locked) { showToast(t().toastLayerLocked); return; }
  if (state.colorMode === 'stencil') {
    state.customBg = '#ffffff';
    state.customFg = '#000000';
    state.colorMode = 'custom';
    document.querySelectorAll('[data-color]').forEach((b) => b.classList.toggle('is-active', b.dataset.color === 'custom'));
    customColorsWrap.hidden = false;
  }
  target.color = quickLineColor.value;
  markDirty();
  renderLayerList();
  scheduleRender();
});

quickBgColor.addEventListener('input', () => {
  state.customBg = quickBgColor.value;
  state.customFg = state.colorMode === 'stencil' ? '#000000' : state.customFg;
  state.colorMode = 'custom';
  inputBg.value = state.customBg;
  document.querySelectorAll('[data-color]').forEach((b) => b.classList.toggle('is-active', b.dataset.color === 'custom'));
  customColorsWrap.hidden = false;
  markDirty();
  renderLayerList();
  scheduleRender();
});

document.querySelectorAll('[data-color]').forEach((btn) => {
  btn.addEventListener('click', () => {
    // Switching back to B/N or Plantilla clears custom per-layer overrides only visually in stencil mode
    if (btn.dataset.color === 'default') {
      state.customBg = '#000000';
      state.customFg = '#f6f8fb';
      for (const l of state.layers) if (l.type === 'vector') l.color = null;
    }
    markDirty();
    setColorMode(btn.dataset.color);
  });
});
inputFg.addEventListener('input', () => {
  state.customFg = inputFg.value;
  const active = getActiveLayer();
  if (active?.type === 'vector') { active.color = null; quickLineColor.value = state.customFg; }
  markDirty();
  renderLayerList();
  scheduleRender();
});
inputBg.addEventListener('input', () => {
  state.customBg = inputBg.value;
  quickBgColor.value = state.customBg;
  markDirty();
  renderLayerList();
  scheduleRender();
});

// Adjustment sliders
for (const key of Object.keys(DEFAULT_PARAMS)) {
  const slider = document.getElementById(`param-${key}`);
  const out = document.getElementById(`val-${key}`);
  syncSliderVisual(slider);
  slider.addEventListener('input', () => {
    const target = ensureVectorTarget();
    if (target.locked) { showToast(t().toastLayerLocked); return; }
    target.params[key] = Number(slider.value);
    out.textContent = slider.value;
    syncSliderVisual(slider);
    markDirty();
    scheduleRegen(target.id);
  });
}

// Variar randomizes seed AND updates all 6 sliders visually
function randInt(lo, hi) { return Math.floor(lo + Math.random() * (hi - lo + 1)); }
btnVary.addEventListener('click', () => {
  const target = ensureVectorTarget();
  if (target.locked) { showToast(t().toastLayerLocked); return; }
  target.seed = ((target.seed + 7919) ^ Math.floor(Math.random() * 99991)) >>> 0;
  target.params = {
    density: randInt(30, 92),
    thornLength: randInt(36, 95),
    thickness: randInt(28, 82),
    curvature: randInt(34, 96),
    ornaments: randInt(32, 96),
    glow: randInt(0, 52),
  };
  syncControlsFromActiveLayer();
  markDirty();
  scheduleRegen(target.id);
  showToast(t().toastVaried(target.name), 1200);
});

// Layers dock actions
btnLayerAdd.addEventListener('click', addVectorLayer);
btnLayerTrace.addEventListener('click', addTraceLayer);
btnLayerDup.addEventListener('click', duplicateActiveLayer);
btnLayerMerge.addEventListener('click', mergeDownActiveLayer);
btnLayerUp.addEventListener('click', () => moveActiveLayer(1));
btnLayerDown.addEventListener('click', () => moveActiveLayer(-1));
btnLayerDel.addEventListener('click', deleteActiveLayer);

layerBlendEl.addEventListener('change', () => {
  const active = getActiveLayer();
  if (!active) return;
  active.blendMode = layerBlendEl.value;
  markDirty();
  scheduleRender();
});
syncSliderVisual(layerOpacityEl);
layerOpacityEl.addEventListener('input', () => {
  const active = getActiveLayer();
  valLayerOpacityEl.textContent = `${layerOpacityEl.value}%`;
  syncSliderVisual(layerOpacityEl);
  if (!active) return;
  active.opacity = Number(layerOpacityEl.value);
  markDirty();
  renderLayerList();
  scheduleRender();
});

// Tracing image action inside Imagen & Salida card
btnTraceImg.addEventListener('click', addTraceLayer);

// ---------- Save / Open / Export ----------
function fallbackDownload(filename, href, isBlob = false) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (isBlob) setTimeout(() => URL.revokeObjectURL(href), 1500);
}

function getExportItems() {
  return state.layers
    .filter((l) => l.visible && l.type === 'vector' && l.strokes.length)
    .map((l) => {
      const entry = compileVectorLayer(l);
      const pivot = l.pivot || (entry.restBounds ? { x: entry.restBounds.cx, y: entry.restBounds.cy } : null);
      return {
        name: l.name,
        artwork: entry.artwork,
        opacity: l.opacity,
        blendMode: l.blendMode,
        color: l.color,
        transform: l.transform,
        pivot,
      };
    });
}

async function handleSave(forceDialog = false) {
  const json = serializeProject(state);
  const defaultName = state.lang === 'es' ? 'mi-thxrn.sigil' : 'my-thxrn.sigil';
  if (window.sigilAPI?.isDesktop) {
    if (!forceDialog && state.currentFilePath) {
      await window.sigilAPI.overwriteProject(state.currentFilePath, json);
      setDirty(false);
      showToast(t().toastSaved);
      return;
    }
    const res = await window.sigilAPI.saveProject(json, defaultName, t().dlgSaveProject);
    if (!res.canceled) { state.currentFilePath = res.filePath; setDirty(false); updateWindowTitle(); showToast(t().toastSaved); }
  } else {
    fallbackDownload(defaultName, URL.createObjectURL(new Blob([json], { type: 'application/json' })), true);
    setDirty(false);
    showToast(t().toastDownloaded);
  }
}

async function handleOpen() {
  if (window.sigilAPI?.isDesktop) {
    const res = await window.sigilAPI.openProject(t().dlgOpenProject);
    if (res.canceled) return;
    try { await applyLoadedProject(parseProject(res.content), res.filePath); }
    catch (err) { showToast(t().toastOpenError(err.message), 3200); }
  } else {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.sigil,.json';
    inp.onchange = async () => {
      if (!inp.files?.length) return;
      try { await applyLoadedProject(parseProject(await inp.files[0].text()), null); }
      catch (err) { showToast(t().toastOpenError(err.message), 3200); }
    };
    inp.click();
  }
}

async function applyLoadedProject(loaded, filePath) {
  pushUndoSnapshot();
  layerCache.clear();
  state.canvasSize = loaded.canvasSize;
  state.showSketch = loaded.showSketch;
  state.colorMode = loaded.colorMode;
  state.customBg = loaded.customBg;
  state.customFg = loaded.customFg;
  state.layers = loaded.layers;
  state.activeLayerId = loaded.activeLayerId;
  state.currentFilePath = filePath;
  state.isDirty = false;
  ensureAllTraceImagesLoaded();
  setColorMode(state.colorMode);
  updateWindowTitle();
  syncResolutionUI();
  syncControlsFromActiveLayer();
  fitView();
  regenerateLayers();
  showToast(t().toastLoaded);
}

async function handleExportSvg() {
  const items = getExportItems();
  if (!items.length) { showToast(t().toastNoExportLayers); return; }
  const pal = resolvePalette(state.colorMode, state.customBg, state.customFg);
  const svg = buildSvgMarkup({
    items,
    width: state.canvasSize.width,
    height: state.canvasSize.height,
    fgColor: pal.fg,
    bgColor: pal.bg,
    transparent: chkTransparent.checked,
    stencilClean: pal.isStencil,
    title: 'THXRN Export',
  });
  const fname = `thxrn${pal.isStencil ? '-stencil' : ''}.svg`;
  if (window.sigilAPI?.isDesktop) {
    const res = await window.sigilAPI.exportSvg(svg, fname, t().dlgExportSvg);
    if (!res.canceled) showToast(t().toastSvgSaved);
  } else {
    fallbackDownload(fname, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), true);
    showToast(t().toastSvgDown);
  }
}

async function handleExportPng() {
  const items = getExportItems();
  if (!items.length) { showToast(t().toastNoExportLayers); return; }
  const pal = resolvePalette(state.colorMode, state.customBg, state.customFg);
  const scale = Math.max(1, parseInt(selPngScale.value, 10) || 2);
  const outW = Math.round(state.canvasSize.width * scale);
  const outH = Math.round(state.canvasSize.height * scale);
  const safeScale = outW > 8192 || outH > 8192 ? Math.min(8192 / state.canvasSize.width, 8192 / state.canvasSize.height) : scale;
  const dataUrl = await exportPngDataUrl({
    items,
    width: state.canvasSize.width,
    height: state.canvasSize.height,
    scale: safeScale,
    fgColor: pal.fg,
    bgColor: pal.bg,
    transparent: chkTransparent.checked,
    stencilClean: pal.isStencil,
  });
  const finalW = Math.round(state.canvasSize.width * safeScale);
  const finalH = Math.round(state.canvasSize.height * safeScale);
  const fname = `thxrn${pal.isStencil ? '-stencil' : ''}-${finalW}x${finalH}.png`;
  if (window.sigilAPI?.isDesktop) {
    const res = await window.sigilAPI.exportPng(dataUrl, fname, t().dlgExportPng);
    if (!res.canceled) showToast(t().toastPngSaved(finalW, finalH));
  } else {
    fallbackDownload(fname, dataUrl);
    showToast(t().toastPngDown(finalW, finalH));
  }
}

// Settings controls (in Settings dialog AND Image & Settings card)
btnSettings.addEventListener('click', () => {
  dlgLangSelect.value = state.lang;
  dlgThemeSelect.value = state.theme;
  dlgToolSideSelect.value = dockLayout.toolSide;
  settingsDialog.showModal();
});
btnSettingsClose.addEventListener('click', () => settingsDialog.close());
btnSettingsDone.addEventListener('click', () => settingsDialog.close());
settingsDialog.addEventListener('click', (e) => { if (e.target === settingsDialog) settingsDialog.close(); });
dlgLangSelect.addEventListener('change', () => setLanguage(dlgLangSelect.value, true));
dlgThemeSelect.addEventListener('change', () => applyTheme(dlgThemeSelect.value, true));
dlgToolSideSelect.addEventListener('change', () => swapToolSide(dlgToolSideSelect.value));
btnDlgResetLayout.addEventListener('click', () => { resetDockLayout(); settingsDialog.close(); });

document.getElementById('btn-save').addEventListener('click', () => handleSave(false));
document.getElementById('btn-open').addEventListener('click', handleOpen);
document.getElementById('btn-quick-png').addEventListener('click', handleExportPng);
document.getElementById('btn-quick-svg').addEventListener('click', handleExportSvg);

// Wire Top Menu Bar Actions
document.querySelectorAll('[data-action]').forEach((item) => {
  item.addEventListener('click', () => {
    const act = item.dataset.action;
    closeAllMenus();
    if (act === 'new') resetNewProject();
    else if (act === 'open') handleOpen();
    else if (act === 'save') handleSave(false);
    else if (act === 'save-as') handleSave(true);
    else if (act === 'export-png') handleExportPng();
    else if (act === 'export-svg') handleExportSvg();
    else if (act === 'undo') undo();
    else if (act === 'redo') redo();
    else if (act === 'vary') btnVary.click();
    else if (act === 'transform') setTool('transform');
    else if (act === 'clear-layer') btnClear.click();
    else if (act.startsWith('res-')) {
      const [wStr, hStr] = act.slice(4).split('x');
      applyCanvasResolution(parseInt(wStr, 10), parseInt(hStr, 10));
    } else if (act === 'color-default') {
      state.customBg = '#000000';
      state.customFg = '#f6f8fb';
      for (const l of state.layers) if (l.type === 'vector') l.color = null;
      setColorMode('default');
    } else if (act === 'color-stencil') setColorMode('stencil');
    else if (act.startsWith('sym-')) setSymmetry(act.slice(4));
    else if (act === 'trace-img') addTraceLayer();
    else if (act === 'open-image-card') {
      if (isCompactViewport()) { openPanelsDrawer(); setCardOpen('image', true); }
      else { if (state.panelCollapsed) togglePanels(); setCardOpen('image', true); }
    } else if (act === 'toggle-grid') setShowGrid(!state.showGrid);
    else if (act === 'toggle-sketch') setShowSketch(!state.showSketch);
    else if (act === 'toggle-panel') togglePanels();
    else if (act === 'swap-tool-side') swapToolSide();
    else if (act === 'reset-layout') resetDockLayout();
    else if (act === 'zoom-in') zoomBy(1.22);
    else if (act === 'zoom-out') zoomBy(1 / 1.22);
    else if (act === 'zoom-fit') fitView();
    else if (act === 'toggle-theme') applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
    else if (act === 'open-settings') btnSettings.click();
    else if (act === 'show-help') helpDialog.showModal();
  });
});

btnHelpClose.addEventListener('click', () => helpDialog.close());
helpDialog.addEventListener('click', (e) => {
  if (e.target === helpDialog) helpDialog.close();
});

// ---------- Keyboard Shortcuts ----------
window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    resetNewProject();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    const k = e.key.toLowerCase();
    if (k === 'n' && isDesktop) { e.preventDefault(); resetNewProject(); return; }
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); return; }
    if (k === 's') { e.preventDefault(); handleSave(e.shiftKey); return; }
    if (k === 'o') { e.preventDefault(); handleOpen(); return; }
    if (k === 't' && isDesktop) { e.preventDefault(); setTool(state.tool === 'transform' ? 'free' : 'transform'); return; }
    if (k === '=' || k === '+') { e.preventDefault(); zoomBy(1.22); return; }
    if (k === '-') { e.preventDefault(); zoomBy(1 / 1.22); return; }
    if (k === '0') { e.preventDefault(); fitView(); return; }
  }
  if (e.code === 'Space' && !state.spaceDown) {
    e.preventDefault();
    state.spaceDown = true;
    canvasStage.classList.add('is-space-ready');
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'b') setTool('free');
  else if (k === 'l') setTool('line');
  else if (k === 'c') setTool('curve');
  else if (k === 'e') setTool('eraser');
  else if (k === 't') setTool('transform');
  else if (k === 'v') btnVary.click();
  else if (k === 'g') setShowGrid(!state.showGrid);
  else if (k === 'h') setShowSketch(!state.showSketch);
  else if (k === '0') fitView();
  else if (k === '+' || k === '=') zoomBy(1.2);
  else if (k === '-') zoomBy(1 / 1.2);
  else if (e.key === 'Tab') { e.preventDefault(); togglePanels(); }
  else if (e.key === 'Escape') {
    if (xformMenu && !xformMenu.hidden) { closeXformMenu(); return; }
    closeAllMenus();
    symPopover.hidden = true;
    btnSymDock.setAttribute('aria-expanded', 'false');
    if (state.curveDraft) { state.curveDraft = null; scheduleRender(); }
    else if (state.tool === 'transform') setTool('free');
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    state.spaceDown = false;
    state.panning = null;
    canvasStage.classList.remove('is-space-ready', 'is-panning');
  }
});

window.addEventListener('resize', () => { resizeCanvas(); fitView(); });

// Demo loader for visual verification (?demo=plume or ?demo=eclipse)
function maybeLoadDemoStroke() {
  if (window.location.search.includes('demo=settings')) {
    setTimeout(() => { settingsDialog.showModal(); }, 80);
  }
  if (window.location.search.includes('demo=overlap')) {
    const s1 = [];
    const s2 = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      s1.push({ x: 320 + t * 440, y: 185 + t * 520 + Math.sin(t * Math.PI) * 55, p: 0.56 });
      s2.push({ x: 435 + t * 440, y: 170 + t * 520 + Math.sin(t * Math.PI) * 55, p: 0.56 });
    }
    const mode = window.location.search.includes('mode=cutout') ? 'cutout' : 'solid';
    const lOv = makeVectorLayer({
      name: mode === 'cutout' ? 'Overlap Cutout' : 'Overlap Solid',
      styleId: 'plume',
      opacity: 100,
      seed: 707,
      overlapMode: mode,
      params: { density: 62, thornLength: 68, thickness: 56, curvature: 74, ornaments: 68, glow: 0 },
      strokes: [
        { id: 'ov1', kind: 'free', points: s1 },
        { id: 'ov2', kind: 'free', points: s2 },
      ],
    });
    state.layers = [lOv];
    state.activeLayerId = lOv.id;
    return;
  }
  if (window.location.search.includes('demo=plume')) {
    const diag = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      diag.push({
        x: 340 + t * 505 - Math.sin(t * Math.PI) * 58,
        y: 710 - t * 505 - Math.sin(t * Math.PI) * 82,
        p: 0.52 + 0.34 * Math.sin(t * Math.PI),
      });
    }
    const lPlume = makeVectorLayer({
      name: state.lang === 'es' ? 'Pluma afilada' : 'Razor Plume',
      styleId: 'plume',
      opacity: 100,
      seed: 707,
      params: { density: 62, thornLength: 68, thickness: 54, curvature: 74, ornaments: 68, glow: 0 },
      strokes: [{ id: 'dp1', kind: 'free', points: diag }],
    });
    state.layers = [lPlume];
    state.activeLayerId = lPlume.id;
    return;
  }
  if (window.location.search.includes('demo=eclipse')) {
    const s1 = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      s1.push({ x: 820 - t * 230 + Math.sin(t * Math.PI * 2.1 - 0.3) * 65, y: 145 + t * 560, p: 0.55 });
    }
    const s2 = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      s2.push({ x: 310 + t * 200 + Math.sin(t * Math.PI * 2.0 + 0.4) * 58, y: 185 + t * 500, p: 0.55 });
    }
    const lRed = makeVectorLayer({
      name: state.lang === 'es' ? 'Red lateral' : 'Side Silk Web',
      styleId: 'silk-web',
      opacity: 82,
      seed: 404,
      params: { density: 62, thornLength: 62, thickness: 48, curvature: 74, ornaments: 66, glow: 8 },
      strokes: [{ id: 'dr1', kind: 'free', points: s2 }],
    });
    const lEcl = makeVectorLayer({
      name: state.lang === 'es' ? 'Eclipse central' : 'Central Eclipse',
      styleId: 'eclipse',
      opacity: 100,
      seed: 505,
      params: { density: 64, thornLength: 66, thickness: 48, curvature: 74, ornaments: 72, glow: 8 },
      strokes: [{ id: 'de1', kind: 'free', points: s1 }],
    });
    state.layers = [lRed, lEcl];
    state.activeLayerId = lEcl.id;
    return;
  }
  if (!window.location.search.includes('demo=1')) return;
  const sPts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    sPts.push({ x: 600 + Math.sin(t * Math.PI * 2.1 - 0.35) * 138, y: 125 + t * 595, p: 0.48 + 0.36 * Math.sin(t * Math.PI) });
  }
  const bgWing = [
    { x: 600, y: 240, p: 0.5 },
    { x: 420, y: 340, p: 0.72 },
    { x: 350, y: 510, p: 0.6 },
  ];
  const isLight = window.location.search.includes('theme=light');
  if (isLight) {
    state.colorMode = 'custom';
    state.customBg = '#f7f5f0';
    state.customFg = '#111318';
  }
  const l1 = makeVectorLayer({
    name: 'Filigrana fondo',
    styleId: 'gothic-filigree',
    symmetry: 'vertical',
    opacity: 72,
    color: isLight ? '#9f1239' : '#f43f5e',
    seed: 202,
    strokes: [{ id: 'd-bg', kind: 'curve', points: bgWing }],
  });
  const l2 = makeVectorLayer({
    name: 'Espinas centrales',
    styleId: 'chrome-thorns',
    opacity: 100,
    color: isLight ? '#0f172a' : null,
    seed: 104,
    transform: { tx: 0, ty: 0, scaleX: 0.92, scaleY: 0.92, rotation: -6, flipX: false, flipY: false },
    pivot: { x: 600, y: 422 },
    strokes: [{ id: 'd-fg', kind: 'free', points: sPts }],
  });
  state.layers = [l1, l2];
  state.activeLayerId = l2.id;
  if (window.location.search.includes('tool=transform')) {
    state.tool = 'transform';
    document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('is-active', b.dataset.tool === 'transform'));
    if (window.location.search.includes('menu=1')) {
      setTimeout(() => {
        const vr = viewport.getBoundingClientRect();
        openXformMenuAt(vr.left + vr.width * 0.58, vr.top + vr.height * 0.34);
      }, 180);
    }
  }
}

initTheme();
populateIconsAndStyles();
applyDockLayout({ refit: false });
maybeLoadDemoStroke();
setColorMode(state.colorMode);
applyTranslations();
syncResolutionUI();
resizeCanvas();
fitView();
regenerateLayers();
