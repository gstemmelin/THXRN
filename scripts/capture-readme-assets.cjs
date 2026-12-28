// Renders HTML plates listed in manifest.json to crisp PNGs via headless Electron.
const { app, BrowserWindow } = require('electron');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');

// Keep Electron alive between sequential offscreen windows.
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  const platesDir = path.resolve(process.env.README_PLATES_DIR || 'docs/.plates');
  const outDir = path.resolve('docs/assets');
  const manifestPath = path.join(platesDir, 'manifest.json');
  const items = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  fs.mkdirSync(outDir, { recursive: true });

  for (const item of items) {
    const win = new BrowserWindow({
      width: item.width,
      height: item.height,
      useContentSize: true,
      enableLargerThanScreen: true,
      frame: false,
      thickFrame: false,
      resizable: true,
      show: false,
      backgroundColor: '#07080b',
      webPreferences: {
        offscreen: true,
        sandbox: true,
      },
    });
    win.setContentSize(item.width, item.height);
    await win.loadURL(pathToFileURL(item.htmlPath).href);
    await win.webContents.executeJavaScript('Promise.all([...document.images].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })))');
    await new Promise((r) => setTimeout(r, 400));
    const img = await win.webContents.capturePage({ x: 0, y: 0, width: item.width, height: item.height });
    const outPath = path.join(outDir, item.name);
    fs.writeFileSync(outPath, img.toPNG());
    const size = img.getSize();
    console.log(`Saved ${item.name} (${size.width}x${size.height}, ${fs.statSync(outPath).size} bytes)`);
    win.destroy();
  }
  app.quit();
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
