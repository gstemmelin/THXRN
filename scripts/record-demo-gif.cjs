// Records a genuine, real-time interactive demo of THXRN v1.15.0 using Electron offscreen
// capture + real Chromium mouse input events (`webContents.sendInputEvent`).
// Saves sequential PNG frames to GIF_FRAMES_DIR (defaults to docs/.gif-frames) for ffmpeg GIF encoding.
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const W = 1440;
const H = 900;
const FPS = 18;
const FRAMES_DIR = path.resolve(process.env.GIF_FRAMES_DIR || 'docs/.gif-frames');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

function strokeWorldPoint(t) {
  // Sweeping left-side S-wing curve on 1200x900 canvas:
  // Gorgeous standalone in all 5 styles, explodes into symmetrical wings under Vertical Mirror!
  return {
    x: 558 - Math.pow(t, 0.88) * 320 + Math.sin(t * Math.PI * 1.85) * 46,
    y: 712 - t * 524 - Math.sin(t * Math.PI) * 52,
  };
}

app.whenReady().then(async () => {
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const root = path.join(__dirname, '..');
  const win = new BrowserWindow({
    width: W,
    height: H,
    useContentSize: true,
    enableLargerThanScreen: true,
    frame: false,
    thickFrame: false,
    resizable: true,
    show: false,
    backgroundColor: '#121418',
    webPreferences: {
      preload: path.join(root, 'electron', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      offscreen: true,
      spellcheck: false,
    },
  });
  win.setContentSize(W, H);

  await win.loadFile(path.join(root, 'index.html'), { query: { lang: 'en', theme: 'dark' } });
  await sleep(700);

  // Inject capture-only visual cursor + ripple overlay (never modifies app source!)
  await win.webContents.executeJavaScript(`(() => {
    const style = document.createElement('style');
    style.textContent = \`
      #rec-cursor {
        position: fixed; left: 0; top: 0; width: 24px; height: 24px;
        pointer-events: none; z-index: 99999;
        transform: translate(-3px, -2px);
        filter: drop-shadow(0 2px 5px rgba(0,0,0,0.65));
        will-change: left, top;
      }
      #rec-cursor.is-down svg { transform: scale(0.86); }
      #rec-cursor svg { width: 24px; height: 24px; display: block; transition: transform 0.08s ease; }
      .rec-ripple {
        position: fixed; width: 10px; height: 10px; border-radius: 50%;
        border: 2px solid #38bdf8;
        background: rgba(56,189,248,0.18);
        pointer-events: none; z-index: 99998;
        transform: translate(-50%, -50%) scale(0.6);
        opacity: 0.95;
      }
      #rec-ink-dot {
        position: fixed; width: 10px; height: 10px; border-radius: 50%;
        border: 1.8px solid #38bdf8;
        background: rgba(56,189,248,0.32);
        pointer-events: none; z-index: 99997;
        transform: translate(-50%, -50%);
        opacity: 0;
      }
      #rec-ink-dot.is-on { opacity: 1; }
    \`;
    document.head.appendChild(style);
    const cur = document.createElement('div');
    cur.id = 'rec-cursor';
    cur.innerHTML = '<svg viewBox="0 0 24 24" fill="none"><path d="M4.5 2.5 L19.2 11.4 L12.4 13.0 L9.4 19.6 Z" fill="#f8fafc" stroke="#090b10" stroke-width="1.65" stroke-linejoin="round"/></svg>';
    document.body.appendChild(cur);
    const dot = document.createElement('div');
    dot.id = 'rec-ink-dot';
    document.body.appendChild(dot);

    window.__recSetCursor = (x, y, down) => {
      cur.style.left = x + 'px';
      cur.style.top = y + 'px';
      cur.classList.toggle('is-down', !!down);
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      dot.classList.toggle('is-on', !!down);
    };
    window.__recRipples = [];
    window.__recSpawnRipple = (x, y) => {
      const el = document.createElement('div');
      el.className = 'rec-ripple';
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      document.body.appendChild(el);
      window.__recRipples.push({ el, age: 0 });
    };
    window.__recTickRipples = (dt) => {
      for (let i = window.__recRipples.length - 1; i >= 0; i--) {
        const r = window.__recRipples[i];
        r.age += dt;
        const p = r.age / 0.36;
        if (p >= 1) { r.el.remove(); window.__recRipples.splice(i, 1); continue; }
        r.el.style.transform = \`translate(-50%, -50%) scale(\${0.6 + p * 3.1})\`;
        r.el.style.opacity = String((1 - p) * 0.92);
      }
    };
    window.__recCenterOf = (sel) => {
      const el = document.querySelector(sel);
      if (!el) throw new Error('Missing selector: ' + sel);
      const b = el.getBoundingClientRect();
      return { x: b.left + b.width * 0.5, y: b.top + b.height * 0.5 };
    };
    // Exact mirror of app.js fitView() for 1200x900 artboard
    window.__recWorldToClient = (wx, wy) => {
      const st = document.getElementById('canvas-stage').getBoundingClientRect();
      const padLeft = 88;
      const padRight = 22 + 282;
      const padTop = 68;
      const padBottom = 34;
      const availW = Math.max(120, st.width - padLeft - padRight);
      const availH = Math.max(120, st.height - padTop - padBottom);
      const zoom = Math.min(Math.max(Math.min(availW / 1200, availH / 900), 0.08), 2.5);
      const ox = padLeft + (availW - 1200 * zoom) * 0.5;
      const oy = padTop + (availH - 900 * zoom) * 0.5;
      return { x: st.left + ox + wx * zoom, y: st.top + oy + wy * zoom };
    };
    // Hide native system cursor during demo
    document.body.style.cursor = 'none';
  })()`);

  // Verify chrome-thorns (style 2) is active at start
  const ui = await win.webContents.executeJavaScript(`({
    start: window.__recWorldToClient(${strokeWorldPoint(0).x}, ${strokeWorldPoint(0).y}),
    filigree: window.__recCenterOf('.style-card[data-style-id="gothic-filigree"]'),
    thorns: window.__recCenterOf('.style-card[data-style-id="chrome-thorns"]'),
    silk: window.__recCenterOf('.style-card[data-style-id="silk-web"]'),
    eclipse: window.__recCenterOf('.style-card[data-style-id="eclipse"]'),
    plume: window.__recCenterOf('.style-card[data-style-id="plume"]'),
    symDock: window.__recCenterOf('#btn-sym-dock'),
    vary: window.__recCenterOf('#btn-vary'),
    stencil: window.__recCenterOf('button[data-color="stencil"]'),
  })`);

  let frameIdx = 0;
  let curX = ui.start.x - 95;
  let curY = ui.start.y + 55;
  let isDown = false;

  const snap = async (extraWaitMs = 0) => {
    await win.webContents.executeJavaScript(
      `window.__recSetCursor(${curX.toFixed(1)}, ${curY.toFixed(1)}, ${isDown}); window.__recTickRipples(${(1 / FPS).toFixed(4)});`,
    );
    // Let rAF + Canvas repaint cleanly
    await win.webContents.executeJavaScript(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
    if (extraWaitMs > 0) await sleep(extraWaitMs);
    const img = await win.webContents.capturePage({ x: 0, y: 0, width: W, height: H });
    const name = `f_${String(frameIdx).padStart(4, '0')}.png`;
    fs.writeFileSync(path.join(FRAMES_DIR, name), img.toPNG());
    frameIdx++;
  };

  const hold = async (count, extraMs = 0) => {
    for (let i = 0; i < count; i++) await snap(i === 0 ? extraMs : 0);
  };

  const moveTo = async (tx, ty, frames, sendMouseMove = true) => {
    const sx = curX, sy = curY;
    for (let i = 1; i <= frames; i++) {
      const p = easeInOut(i / frames);
      curX = lerp(sx, tx, p);
      curY = lerp(sy, ty, p);
      if (sendMouseMove) {
        win.webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(curX), y: Math.round(curY) });
      }
      await snap();
    }
  };

  const clickHere = async () => {
    await win.webContents.executeJavaScript(`window.__recSpawnRipple(${curX.toFixed(1)}, ${curY.toFixed(1)})`);
    win.webContents.sendInputEvent({ type: 'mouseDown', x: Math.round(curX), y: Math.round(curY), button: 'left', clickCount: 1 });
    isDown = true;
    await snap(25);
    win.webContents.sendInputEvent({ type: 'mouseUp', x: Math.round(curX), y: Math.round(curY), button: 'left', clickCount: 1 });
    isDown = false;
    await snap(95); // give procedural engine time to regenerate & paint
  };

  // --- CHOREOGRAPHY (~10.9 s at 18 fps) ---
  // 1. Enter cleanly to start of stroke
  await hold(3);
  await moveTo(ui.start.x, ui.start.y, 7);

  // 2. Real freehand S-wing stroke drawing!
  isDown = true;
  win.webContents.sendInputEvent({ type: 'mouseDown', x: Math.round(curX), y: Math.round(curY), button: 'left', clickCount: 1 });
  await snap(15);
  const drawFrames = 26;
  const subSteps = 3;
  for (let i = 1; i <= drawFrames; i++) {
    const pPrev = easeInOut((i - 1) / drawFrames);
    const pCurr = easeInOut(i / drawFrames);
    for (let s = 1; s <= subSteps; s++) {
      const t = lerp(pPrev, pCurr, s / subSteps);
      const wp = strokeWorldPoint(t);
      const cp = await win.webContents.executeJavaScript(`window.__recWorldToClient(${wp.x.toFixed(2)}, ${wp.y.toFixed(2)})`);
      curX = cp.x;
      curY = cp.y;
      win.webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(curX), y: Math.round(curY), modifiers: ['leftButtonDown'] });
    }
    await snap();
  }

  // 3. Release -> Instant Chrome Thorns transformation!
  win.webContents.sendInputEvent({ type: 'mouseUp', x: Math.round(curX), y: Math.round(curY), button: 'left', clickCount: 1 });
  await win.webContents.executeJavaScript(`window.__recSpawnRipple(${curX.toFixed(1)}, ${curY.toFixed(1)})`);
  isDown = false;
  await hold(20, 140);

  // 4. Switch live across remaining 4 styles (exact same stroke!)
  await moveTo(ui.filigree.x, ui.filigree.y, 8);
  await clickHere();
  await hold(10);

  await moveTo(ui.silk.x, ui.silk.y, 5);
  await clickHere();
  await hold(10);

  await moveTo(ui.eclipse.x, ui.eclipse.y, 5);
  await clickHere();
  await hold(10);

  await moveTo(ui.plume.x, ui.plume.y, 5);
  await clickHere();
  await hold(11);

  // 5. Open floating Mirror popover & activate Vertical Mirror!
  await moveTo(ui.symDock.x, ui.symDock.y, 10);
  await clickHere();
  await hold(4);

  const vertBtn = await win.webContents.executeJavaScript(`window.__recCenterOf('#sym-popover button[data-sym="vertical"]')`);
  await moveTo(vertBtn.x, vertBtn.y, 6);
  await clickHere();
  await hold(16, 80);

  // 6. Click Vary (seed randomization on symmetrical wings)
  await moveTo(ui.vary.x, ui.vary.y, 9);
  await clickHere();
  await hold(12, 60);

  // 7. Click Stencil (#000 on #fff tattoo stencil!)
  await moveTo(ui.stencil.x, ui.stencil.y, 7);
  await clickHere();
  await hold(24, 60);

  console.log(`Recorded ${frameIdx} real THXRN frames (${(frameIdx / FPS).toFixed(2)}s @ ${FPS}fps) -> ${FRAMES_DIR}`);
  win.destroy();
  app.quit();
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
