// Builds assets/icon.png (512x512) and multi-size Windows assets/icon.ico (256..16px)
// directly from the user's crisp winged sigil artwork in assets/icon2.png:
//   - Auto-crops excess dark margins around the white sigil.
//   - Converts luminance cleanly to alpha over a sleek obsidian rounded badge.
//   - Applies gentle crispness lift & subtle thickness boost at small sizes (48/32/16px)
//     so razor-fine wingtips stay readable in the taskbar, titlebar, and Explorer.
//   - Also saves preview/icon-check.png on dark + light backgrounds for visual QA.
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

function packIco(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir.writeUInt8(size >= 256 ? 0 : size, 0);
    dir.writeUInt8(size >= 256 ? 0 : size, 1);
    dir.writeUInt8(0, 2);
    dir.writeUInt8(0, 3);
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirEntries.push(dir);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

app.whenReady().then(async () => {
  const root = path.join(__dirname, '..');
  const srcPath = path.join(root, 'assets', 'icon2.png');
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing source icon artwork: ${srcPath}`);
  }
  const srcB64 = fs.readFileSync(srcPath).toString('base64');
  const srcDataUrl = `data:image/png;base64,${srcB64}`;

  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body>
  <script>
  window.buildIcons = async (dataUrl) => {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext('2d', { willReadFrequently: true });
    tctx.drawImage(img, 0, 0);
    const id = tctx.getImageData(0, 0, w, h);
    const d = id.data;

    // 1) Find tight bounding box of the white sigil pixels
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const a = d[i + 3] / 255;
        if (lum * a > 20) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) throw new Error('Source image appears empty');

    const pad = 6;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;

    // 2) Extract pure crisp white alpha mask from cropped artwork
    const crop = document.createElement('canvas');
    crop.width = cw;
    crop.height = ch;
    const cctx = crop.getContext('2d', { willReadFrequently: true });
    cctx.drawImage(tmp, minX, minY, cw, ch, 0, 0, cw, ch);
    const cid = cctx.getImageData(0, 0, cw, ch);
    const cd = cid.data;
    for (let i = 0; i < cd.length; i += 4) {
      const lum = 0.299 * cd[i] + 0.587 * cd[i + 1] + 0.114 * cd[i + 2];
      const srcA = cd[i + 3] / 255;
      const eff = lum * srcA;
      // Clean threshold ramp kills dark compression haze while keeping smooth anti-aliased edges
      const a = Math.max(0, Math.min(1, (eff - 10) / 220));
      cd[i] = 250;
      cd[i + 1] = 252;
      cd[i + 2] = 255;
      cd[i + 3] = Math.round(a * 255);
    }
    cctx.putImageData(cid, 0, 0);

    function drawRoundRect(ctx, x, y, rw, rh, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + rw, y, x + rw, y + rh, r);
      ctx.arcTo(x + rw, y + rh, x, y + rh, r);
      ctx.arcTo(x, y + rh, x, y, r);
      ctx.arcTo(x, y, x + rw, y, r);
      ctx.closePath();
    }

    function renderIcon(size, boostSmall = false) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const s = size / 512;

      // Sleek obsidian rounded-square tile matched to THXRN UI
      const inset = 16 * s;
      const box = size - inset * 2;
      const radius = 108 * s;

      drawRoundRect(ctx, inset, inset, box, box, radius);
      const bg = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.04, size * 0.5, size * 0.5, size * 0.56);
      bg.addColorStop(0, '#191d25');
      bg.addColorStop(0.55, '#090b0f');
      bg.addColorStop(1, '#020304');
      ctx.fillStyle = bg;
      ctx.fill();

      // Subtle metallic glass rim
      ctx.save();
      drawRoundRect(ctx, inset + 2.5 * s, inset + 2.5 * s, box - 5 * s, box - 5 * s, Math.max(2, radius - 2 * s));
      const rim = ctx.createLinearGradient(inset, inset, size - inset, size - inset);
      rim.addColorStop(0, 'rgba(180, 198, 224, 0.58)');
      rim.addColorStop(0.45, 'rgba(62, 74, 94, 0.35)');
      rim.addColorStop(1, 'rgba(145, 165, 196, 0.48)');
      ctx.strokeStyle = rim;
      ctx.lineWidth = Math.max(1, 5.5 * s);
      ctx.stroke();
      ctx.restore();

      // Clip artwork cleanly inside tile and fit centered with balanced padding
      ctx.save();
      drawRoundRect(ctx, inset + 4 * s, inset + 4 * s, box - 8 * s, box - 8 * s, Math.max(2, radius - 4 * s));
      ctx.clip();

      const maxDrawW = box * 0.90;
      const maxDrawH = box * 0.86;
      const scale = Math.min(maxDrawW / cw, maxDrawH / ch);
      const dw = cw * scale;
      const dh = ch * scale;
      const dx = (size - dw) * 0.5;
      // Optical nudge slightly upward since the lower V-tails are lighter than the upper wings
      const dy = (size - dh) * 0.5 + 8 * s;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (boostSmall) {
        // Soft tight reinforcement halo + double-pass alpha lift so fine wingtips stay razor-legible at 16-48px
        ctx.save();
        ctx.shadowColor = 'rgba(244, 248, 255, 0.72)';
        ctx.shadowBlur = size <= 20 ? 1.1 : size <= 36 ? 1.3 : 1.5;
        ctx.drawImage(crop, dx, dy, dw, dh);
        ctx.restore();
        ctx.drawImage(crop, dx, dy, dw, dh);
      } else {
        // Crisp soft aura behind the pure white emblem
        ctx.save();
        ctx.shadowColor = 'rgba(198, 218, 250, 0.24)';
        ctx.shadowBlur = 18 * s;
        ctx.drawImage(crop, dx, dy, dw, dh);
        ctx.restore();
        ctx.drawImage(crop, dx, dy, dw, dh);
      }
      ctx.restore();

      return c.toDataURL('image/png');
    }

    const sizes = [512, 256, 128, 64, 48, 32, 16];
    const results = {};
    for (const sz of sizes) {
      results[sz] = renderIcon(sz, sz <= 48);
    }

    // Build visual QA contact sheet showing sizes on dark & light backgrounds
    const qa = document.createElement('canvas');
    qa.width = 960;
    qa.height = 420;
    const qctx = qa.getContext('2d');
    qctx.fillStyle = '#14171d';
    qctx.fillRect(0, 0, 960, 210);
    qctx.fillStyle = '#eceff4';
    qctx.fillRect(0, 210, 960, 210);

    const drawList = [
      { sz: 180, src: 512, x: 30, label: '512→180' },
      { sz: 128, src: 128, x: 240, label: '128' },
      { sz: 64, src: 64, x: 410, label: '64' },
      { sz: 48, src: 48, x: 520, label: '48' },
      { sz: 32, src: 32, x: 615, label: '32' },
      { sz: 16, src: 16, x: 695, label: '16' },
      { sz: 64, src: 16, x: 760, label: '16 (4×)' },
    ];

    for (const row of [0, 1]) {
      const yBase = row === 0 ? 102 : 312;
      qctx.fillStyle = row === 0 ? '#9aa3b2' : '#475569';
      qctx.font = '12px "Segoe UI", sans-serif';
      for (const item of drawList) {
        const im = new Image();
        im.src = results[item.src];
        await im.decode();
        qctx.imageSmoothingEnabled = item.label !== '16 (4×)';
        qctx.drawImage(im, item.x, yBase - item.sz / 2, item.sz, item.sz);
        qctx.fillText(item.label, item.x, yBase + 98 - (item.sz < 100 ? 0 : 0));
      }
      qctx.fillText(row === 0 ? 'Dark bg' : 'Light bg', 865, yBase);
    }

    return {
      cropInfo: { srcW: w, srcH: h, minX, minY, maxX, maxY, cw, ch },
      results,
      qa: qa.toDataURL('image/png'),
    };
  };
  </script></body></html>`;

  const win = new BrowserWindow({
    width: 600,
    height: 600,
    show: false,
    webPreferences: { offscreen: true, sandbox: true },
  });

  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  const out = await win.webContents.executeJavaScript(`window.buildIcons(${JSON.stringify(srcDataUrl)})`);

  const toBuf = (dataUrl) => Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');

  const png512 = toBuf(out.results[512]);
  fs.writeFileSync(path.join(root, 'assets', 'icon.png'), png512);

  const icoSizes = [256, 128, 64, 48, 32, 16];
  const entries = icoSizes.map((sz) => ({ size: sz, png: toBuf(out.results[sz]) }));
  const icoBuf = packIco(entries);
  fs.writeFileSync(path.join(root, 'assets', 'icon.ico'), icoBuf);

  fs.mkdirSync(path.join(root, 'preview'), { recursive: true });
  fs.writeFileSync(path.join(root, 'preview', 'icon-check.png'), toBuf(out.qa));

  console.log('Cropped artwork:', out.cropInfo);
  console.log(`Built assets/icon.png (${png512.length} bytes) & assets/icon.ico (${icoBuf.length} bytes, ${icoSizes.join('/')}px)`);
  console.log('Saved preview/icon-check.png');

  win.destroy();
  app.quit();
});
