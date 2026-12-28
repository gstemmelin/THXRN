// Electron main process — 100% offline Windows desktop app.
const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

let mainWindow = null;

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.ico');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1060,
    minHeight: 680,
    backgroundColor: '#121418',
    icon: fs.existsSync(iconPath) ? iconPath : path.join(__dirname, '..', 'assets', 'icon.png'),
    title: 'THXRN v1.15',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#17191e',
      symbolColor: '#c9d1dd',
      height: 30,
    },
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Hide default menu bar cleanly so the canvas owns the window.
  Menu.setApplicationMenu(null);

  const query = {};
  if (process.env.SIGIL_DEMO) query.demo = process.env.SIGIL_DEMO;
  if (process.env.SIGIL_THEME) query.theme = process.env.SIGIL_THEME;
  if (process.env.SIGIL_TOOL) query.tool = process.env.SIGIL_TOOL;
  if (process.env.SIGIL_LAYOUT) query.layout = process.env.SIGIL_LAYOUT;
  if (process.env.SIGIL_LANG) query.lang = process.env.SIGIL_LANG;
  if (process.env.SIGIL_MODE) query.mode = process.env.SIGIL_MODE;
  if (process.env.SIGIL_MENU) query.menu = process.env.SIGIL_MENU;
  mainWindow.loadFile(path.join(__dirname, '..', 'index.html'), { query });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Optional screenshot mode for automated UI verification (no external flags needed by users).
  if (process.env.SIGIL_CAPTURE_PATH) {
    mainWindow.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 900));
      const img = await mainWindow.webContents.capturePage();
      fs.writeFileSync(process.env.SIGIL_CAPTURE_PATH, img.toPNG());
      app.quit();
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC: Keep native Windows caption buttons matched with dark/light studio theme
ipcMain.handle('sigil:set-titlebar-theme', (_evt, { theme }) => {
  if (!mainWindow || typeof mainWindow.setTitleBarOverlay !== 'function') return { ok: false };
  const isLight = theme === 'light';
  try {
    mainWindow.setTitleBarOverlay({
      color: isLight ? '#eceff4' : '#17191e',
      symbolColor: isLight ? '#1e2430' : '#c9d1dd',
      height: 30,
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
});

// IPC: Save project (.sigil JSON)
ipcMain.handle('sigil:save-project', async (_evt, { content, suggestedName, title }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: title || 'Save project',
    defaultPath: suggestedName || 'my-thxrn.sigil',
    filters: [
      { name: 'THXRN Project (*.sigil)', extensions: ['sigil'] },
      { name: 'JSON (*.json)', extensions: ['json'] },
    ],
  });
  if (canceled || !filePath) return { canceled: true };
  fs.writeFileSync(filePath, content, 'utf8');
  return { canceled: false, filePath };
});

// IPC: Open project (.sigil JSON)
ipcMain.handle('sigil:open-project', async (_evt, opts = {}) => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: opts?.title || 'Open project',
    properties: ['openFile'],
    filters: [
      { name: 'THXRN Project (*.sigil)', extensions: ['sigil', 'json'] },
    ],
  });
  if (canceled || !filePaths || !filePaths.length) return { canceled: true };
  const filePath = filePaths[0];
  const content = fs.readFileSync(filePath, 'utf8');
  return { canceled: false, filePath, content };
});

// IPC: Export SVG
ipcMain.handle('sigil:export-svg', async (_evt, { svgContent, suggestedName, title }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: title || 'Export vector SVG',
    defaultPath: suggestedName || 'thxrn.svg',
    filters: [{ name: 'SVG Vector Graphic (*.svg)', extensions: ['svg'] }],
  });
  if (canceled || !filePath) return { canceled: true };
  fs.writeFileSync(filePath, svgContent, 'utf8');
  return { canceled: false, filePath };
});

// IPC: Export PNG (data URL -> binary PNG file)
ipcMain.handle('sigil:export-png', async (_evt, { dataUrl, suggestedName, title }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: title || 'Export high-res PNG',
    defaultPath: suggestedName || 'thxrn.png',
    filters: [{ name: 'PNG Image (*.png)', extensions: ['png'] }],
  });
  if (canceled || !filePath) return { canceled: true };
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(filePath, Buffer.from(base64, 'base64'));
  return { canceled: false, filePath };
});

// IPC: Save to existing path directly (fast Ctrl+S on previously saved project)
ipcMain.handle('sigil:overwrite-project', async (_evt, { filePath, content }) => {
  if (!filePath || typeof filePath !== 'string') return { ok: false };
  fs.writeFileSync(filePath, content, 'utf8');
  return { ok: true, filePath };
});

// IPC: Open local image file (offline) as base64 Data URL for conversion or tracing
const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

ipcMain.handle('sigil:open-image', async (_evt, { title } = {}) => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: title || 'Seleccionar imagen',
    properties: ['openFile'],
    filters: [
      { name: 'Imágenes (*.png, *.jpg, *.jpeg, *.webp, *.bmp, *.svg)', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'svg'] },
    ],
  });
  if (canceled || !filePaths || !filePaths.length) return { canceled: true };
  const filePath = filePaths[0];
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_BY_EXT[ext] || 'image/png';
  const buf = fs.readFileSync(filePath);
  const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
  return { canceled: false, filePath, name: path.basename(filePath), dataUrl };
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
