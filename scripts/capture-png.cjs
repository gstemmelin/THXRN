// Uses Electron offscreen BrowserWindow to capture crisp PNG screenshots of preview/sheet.html
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const htmlPath = path.resolve(process.argv[2] || path.join(__dirname, '../preview/sheet.html'));
  const outPath = path.resolve(process.argv[3] || path.join(__dirname, '../preview/sheet.png'));
  const width = parseInt(process.argv[4] || '1440', 10);
  const height = parseInt(process.argv[5] || '1180', 10);

  const win = new BrowserWindow({
    width,
    height,
    show: false,
    paintWhenInitiallyHidden: true,
    backgroundColor: '#14161b',
    webPreferences: {
      offscreen: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  await win.loadFile(htmlPath);
  await new Promise((r) => setTimeout(r, 700));
  win.showInactive();
  await new Promise((r) => setTimeout(r, 500));
  const img = await win.webContents.capturePage();
  fs.writeFileSync(outPath, img.toPNG());
  console.log('Captured:', outPath, img.getSize());
  app.quit();
});
