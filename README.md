<div align="center">

<img src="docs/assets/hero-banner.png" alt="THXRN — Procedural Cybersigilism & Neotribal Vector Studio" width="100%" />

<br />

**[English](README.md) · [Español](README.es.md)**

<br />

![Version](https://img.shields.io/badge/version-1.15.0-f6f8fb?style=flat-square&labelColor=0d1016)
![Platform](https://img.shields.io/badge/platform-Web%20%2B%20Windows%20x64-94a3b8?style=flat-square&labelColor=0d1016)
![Engine](https://img.shields.io/badge/engine-Procedural%20Vector%20%7C%20Zero%20AI-38bdf8?style=flat-square&labelColor=0d1016)
![Offline](https://img.shields.io/badge/network-100%25%20Local%20%7C%20No%20Backend-cbd5e1?style=flat-square&labelColor=0d1016)
![Languages](https://img.shields.io/badge/UI-EN%20%2F%20ES-e2e8f0?style=flat-square&labelColor=0d1016)

<p>
  <strong>Draw a simple line, curve, or freehand sketch — THXRN transforms it in real time into razor-sharp cybersigilism &amp; neotribal vector art.</strong><br />
  Powered by pure procedural geometry and boolean path math. No accounts, no backend, no AI APIs.
</p>

<p>
  <a href="https://gstemmelin.github.io/THXRN/"><img src="https://img.shields.io/badge/Open_Web_App-gstemmelin.github.io%2FTHXRN-f6f8fb?style=for-the-badge&labelColor=0d1016" alt="Open THXRN Web App" /></a>
</p>

[Live Web App](https://gstemmelin.github.io/THXRN/) · [Demo](#demo) · [Styles](#5-procedural-styles) · [How It Works](#how-it-works) · [Interface](#interface) · [Features](#features) · [Quick Start](#quick-start) · [Shortcuts](#keyboard-shortcuts)

</div>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="demo"></a>
## ◆ Live Demo

<p align="center">
  <img src="docs/assets/demo.gif" alt="THXRN real-time demo: drawing a freehand stroke, instant Chrome Thorns transform, switching across all 5 styles, enabling Vertical Mirror, Vary seed randomization, and clean Stencil mode" width="100%" />
  <br />
  <sub><em>Recorded live in <strong>THXRN v1.15.0</strong> — freehand stroke → instant <strong>Chrome Thorns</strong> → switch all 5 styles → <strong>Vertical Mirror</strong> → <strong>Vary</strong> → clean <strong>Stencil</strong>.</em></sub>
</p>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

## Why THXRN?

**THXRN** is a standalone offline desktop studio for Windows built for tattoo artists, graphic designers, streetwear illustrators, and visual creators who want expressive **cybersigilism** and **neotribal** ornaments grounded in their own hand-drawn flow.

- **Your stroke stays the spine:** every thorn, scroll, meniscus cell, and scythe blade grows *tangentially* from your sketch rather than stamping random clips on top.
- **Pure vector, instant feedback:** every style evaluates in milliseconds on CPU via `clipper-lib` boolean operations and outputs smooth, resolution-independent SVG paths.
- **Mouse &amp; graphics tablet ready:** uses Pointer Events with `getCoalescedEvents()` and stylus pressure sensitivity.
- **Stencil-ready out of the box:** switch to **Stencil** mode to strip glow filters, normalize blend modes, and export crisp `#000` ink on `#fff` paper.

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="5-procedural-styles"></a>
## ◆ 5 Procedural Styles

All artwork below was generated live by the **THXRN v1.15.0** engine with zero AI — each card includes a **Dark Mode** canvas alongside a **Clean Stencil B/W** inset preview, actual ring count, and CPU generation time.

<p align="center">
  <img src="docs/assets/styles-showcase.png" alt="THXRN 5 Procedural Styles: Gothic Filigree, Chrome Thorns, Silk Web, Eclipse, and Razor Plume" width="100%" />
</p>

| # | Style | Spanish Name | Visual DNA | Module |
| :-: | --- | --- | --- | --- |
| **01** | **Gothic Filigree** | *Filigrana gótica* | Double-outline S-scrolls, spiral C-volutes, sweeping scythe leaves &amp; central gothic cross medallion via negative miter offset. | [`gothic-filigree.js`](src/core/styles/gothic-filigree.js) |
| **02** | **Chrome Thorns** | *Espinas cromadas* | Aggressive long needles, acute scythe hooks, interlocking arch loops, tapered terminal lances &amp; carved metallic reflection slits. | [`chrome-thorns.js`](src/core/styles/chrome-thorns.js) |
| **03** | **Silk Web** | *Red orgánica* | Organic hollow bubble cells fused via morphological closing (`+R / -R`) into meniscus webs with whisper-thin circular C-arcs. | [`silk-web.js`](src/core/styles/silk-web.js) |
| **04** | **Eclipse** | *Eclipse* | Craggy hollow organic spine, open broken lunar arcs, spiked crescent crown with cellular cutouts &amp; hanging gothic pendulum. | [`eclipse.js`](src/core/styles/eclipse.js) |
| **05** | **Razor Plume** | *Pluma afilada* | Solid calligraphic silhouette with bare sweeping quill tail, forward-swept flame ribs, sickle arches &amp; concave diamond hubs. | [`plume.js`](src/core/styles/plume.js) |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="how-it-works"></a>
## ◆ How It Works

Every stroke follows a deterministic, real-time procedural pipeline — adjust any slider, swap styles, change symmetry, or hit **Vary (`V`)** and existing strokes regenerate instantaneously without redrawing.

<p align="center">
  <img src="docs/assets/pipeline-sketch-to-sigil.png" alt="THXRN Pipeline: Raw Sketch to Procedural Geometry to Clean Stencil" width="100%" />
</p>

### Multi-Axis Symmetry

Live dashed guide axes mirror every stroke per layer — toggle instantly from the floating toolbar **Mirror** popover, top menu, or **Style** panel.

<p align="center">
  <img src="docs/assets/symmetry-modes.png" alt="THXRN Symmetry Modes: None, Vertical, Horizontal, Quad, Radial x4, Radial x8" width="100%" />
</p>

> Also includes **Radial ×6** (`none`, `vertical`, `horizontal`, `quad`, `radial-4`, `radial-6`, `radial-8`).

### Stroke Overlap Mode *(v1.14+)*

Drawing two strokes next to each other — or mirroring halves across the center axis — no longer forces black checkerboard intersections. Choose the overlap behavior **per layer** directly beneath **Symmetry** (persisted in `.sigil` v5):

<p align="center">
  <img src="docs/assets/overlap-comparison.png" alt="THXRN Overlap Mode Comparison: Solid vs Cutout" width="100%" />
</p>

### Clean Stencil ↔ Dark Mode Export

One click toggles between dark obsidian studio preview, clean **Stencil** (`#000` on `#fff`, glow filters stripped, blend modes normalized), or any **Custom** line &amp; canvas color combination — exportable as crisp **SVG** or **1×–4× high-DPI PNG** with optional transparency.

<p align="center">
  <img src="docs/assets/stencil-split.png" alt="Clean Stencil vs Dark Mode Split Showcase" width="100%" />
</p>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="interface"></a>
## ◆ Interface

Designed to keep the canvas front and center with **Dark** (default) and **Light** themes synced to the native Windows titlebar overlay, **draggable dockable panels** (`Style`, `Image & Export`, `Layers`), a movable tool dock (left/right), and full **English / Español** localization inside **⚙ Settings**.

<table>
  <tr>
    <th width="50%">Dark Theme · Free Transform &amp; Right-Click Menu (v1.15)</th>
    <th width="50%">Light Theme · Dual-Layer Custom Palette (v1.15)</th>
  </tr>
  <tr>
    <td><img src="docs/assets/app-dark.png" alt="THXRN v1.15 Dark Theme with Transform Gizmo and Right-Click Context Menu" width="100%" /></td>
    <td><img src="docs/assets/app-light.png" alt="THXRN v1.15 Light Theme with Red Filigree and Black Chrome Thorns Layers" width="100%" /></td>
  </tr>
</table>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="features"></a>
## ◆ Features

| Category | Capabilities |
| --- | --- |
| **Drawing Tools** | Freehand brush (`B`), straight line (`L`), 2-step Bézier curve (`C`), stroke eraser (`E`), mouse &amp; stylus pressure support via Pointer Events. |
| **Photoshop-Style Transform (`T`)** | Bounding-box gizmo with corner scale, edge stretch, rotation stem, pivot crosshair, floating options bar (`Scale`, `Angle`, `Flip H/V`, `Reset`, `Shift` snap to 15°), **plus right-click context menu**: Rotate `180°`, `+90°`, `-90°`, Flip H/V, Center on Canvas, Fit to Canvas, Duplicate Layer, Reset Transform, Done. |
| **Procedural Controls** | 6 live sliders — **Density**, **Length**, **Weight**, **Curve**, **Ornaments**, **Glow** — plus **Vary (`V`)** seed randomizer. |
| **Multi-Layer Studio** | Unlimited vector layers &amp; non-exportable **Tracing Image** reference layers (`PNG`, `JPG`, `WEBP`, `BMP`, `GIF`, `SVG`). Per-layer color, opacity (`0–100%`), visibility, lock, rename (double-click), duplicate, merge down, reorder, delete, and **7 blend modes** (`Normal`, `Multiply`, `Screen`, `Overlay`, `Lighten`, `Darken`, `Difference`). |
| **Color &amp; Canvas Presets** | `B&W`, `Stencil` (tattoo-ready `#000`/`#fff`), and `Custom` line/background colors. Canvas sizes: `1200×900`, `1080×1080`, `1080×1920`, `1920×1080`, `2560×1440`, `3840×2160`, `2480×3508 (A4 300 dpi)`, or custom `256–8192 px`. |
| **Projects &amp; Export** | Save/open editable `.sigil` JSON v5 projects (backward-compatible with v1–v4; skips legacy removed script layers and safely falls back unknown style IDs). Export **SVG** (transparent or opaque) and **PNG** (`1×`–`4×` scale, solid or transparent). |
| **Workspace &amp; UX** | Drag panels by their `⋮⋮` header to reorder or dock left/right, swap tool dock side, guide grid (`G`), original sketch overlay (`H`), hide/show panels (`Tab`), undo/redo (`Ctrl+Z` / `Ctrl+Y`), EN/ES UI, Dark/Light themes. |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="quick-start"></a>
## ◆ Quick Start

### Use it in the Browser *(desktop, tablet & phone)*

Open **[https://gstemmelin.github.io/THXRN/](https://gstemmelin.github.io/THXRN/)** — everything runs 100% locally inside your browser with zero uploads, responsive touch layout (slide-in Panels drawer &amp; pinch-to-zoom), and unsaved-changes warnings.

### Run the Portable App *(Windows desktop, no coding required)*

1. Download **`THXRN.exe`** from **GitHub Releases** (or open your local `release/` folder after running `npm run dist:portable`).
2. Double-click **`THXRN.exe`** (~79 MB, self-contained Windows x64 portable executable).
3. Draw on the canvas immediately — no installation or internet connection required.

> **Tip:** To switch the interface to **Español**, click the **⚙ Settings** button in the top-right titlebar and pick `Español` under **Language**.

<details>
<summary><strong>Regenerate app icon or README graphics</strong></summary>

```bash
# Rebuild assets/icon.png (512×512) & multi-size assets/icon.ico (256..16 px) from assets/icon2.png
npm run build:icon

# Regenerate README design plates under docs/assets/
node scripts/build-readme-assets.mjs
npx electron scripts/capture-readme-assets.cjs
```

> `docs/` is intentionally excluded from `package.json` `build.files`, so README graphics never bloat `THXRN.exe`.

</details>

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="keyboard-shortcuts"></a>
## ◆ Keyboard Shortcuts

| Shortcut | Action | Shortcut | Action |
| :---: | --- | :---: | --- |
| `B` | Freehand brush | `V` | Vary design &amp; sliders |
| `L` | Straight line | `G` | Toggle guide grid |
| `C` | 2-step curve | `H` | Show/hide original sketch |
| `E` | Stroke eraser | `Tab` | Show/hide floating panels |
| `T` / `Ctrl+T` *(Desktop)* | Transform active layer | `Space + Drag` | Pan canvas |
| `Right-click` *(Move)* | Photoshop-style Transform menu | `Wheel` / `+` `-` / `0` | Zoom / Fit canvas |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo | `Esc` | Close menu / cancel curve / exit Move |
| `Alt+N` *(Web)* / `Ctrl+N` *(Desktop)* | New project | `Ctrl+S` / `Ctrl+O` | Save / Open `.sigil` |

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<a id="project-structure"></a>
## ◆ Project Structure

```text
DrawToSigilism/
├── electron/
│   ├── main.js               # Frameless window, titlebar theme sync, offline IPC dialogs
│   └── preload.js            # Sandboxed preload bridge
├── src/
│   ├── core/
│   │   ├── styles/           # 5 procedural style engines + overlap.js + registry
│   │   ├── clipper-adapter.js# ClipperLib boolean union / difference / miter offset wrapper
│   │   ├── exporter.js       # Single-source SVG serializer & high-DPI PNG exporter
│   │   ├── geometry.js       # Variable-width ribbons, thorns, spiral curves & symmetry transforms
│   │   ├── math.js           # Stroke smoothing, curvature peaks & Frenet frames
│   │   ├── project.js        # .sigil JSON v5 serializer + v1–v4 backward migration
│   │   └── rng.js            # Deterministic seeded PRNG & 1D value noise
│   ├── ui/                   # Studio state/canvas app.js, EN/ES i18n, icons & live thumbnails
│   ├── styles/app.css        # Dark/Light design tokens & dockable studio layout
│   └── vendor/clipper.js     # Bundled offline ClipperLib build
├── assets/                   # Custom winged sigil icon (icon2.png → icon.png / icon.ico)
├── docs/assets/              # README visual banners, galleries & live app captures
├── scripts/                  # Core verification, icon builder, after-pack metadata & preview scripts
├── index.html                # Studio shell
└── package.json              # Electron 35 + electron-builder configuration (THXRN v1.15.0)
```

<p align="center"><img src="docs/assets/divider.svg" alt="" width="100%" /></p>

<details>
<summary><strong>Tech Stack &amp; Changelog Highlights</strong></summary>

- **Stack:** Electron `^35.0.0`, `electron-builder` `^25.1.8`, `clipper-lib` `^6.4.2`, `rcedit` `^5.0.2`, vanilla ES modules + HTML5 Canvas 2D + SVG.
- **v1.15.0:** Photoshop-style right-click Transform context menu (Rotate `180°`/`+90°`/`-90°`, Flip H/V, Center, Fit, Duplicate, Reset, Done) integrated with Undo/Redo &amp; EN/ES UI.
- **v1.14.0:** Per-layer **Overlap** mode (`Solid` default eliminates crossing checkerboard knockouts; optional `Cutout` keeps compound `evenodd` inversions) across all 5 styles, thumbnails, SVG/PNG export &amp; `.sigil` v5.
- **v1.13.0:** Added **Razor Plume** (Style 5), compact `3 + 2` style grid, and custom winged sigil application icon (`assets/icon.ico` embedded into `THXRN.exe`).
- **Earlier milestones:** Rebranded to **THXRN**, EN/ES Settings dialog, draggable dockable panels, multi-layer stack with Tracing Image layers, and clean `v5` schema with `v1–v4` migration.

</details>

<div align="center">

<sub>Built with pure procedural geometry · Zero AI · <strong>THXRN v1.15.0</strong> · Created by <strong>gstemmelin</strong></sub>

</div>
