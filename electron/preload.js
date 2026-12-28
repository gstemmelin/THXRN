const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sigilAPI', {
  isDesktop: true,
  saveProject: (content, suggestedName, title) => ipcRenderer.invoke('sigil:save-project', { content, suggestedName, title }),
  overwriteProject: (filePath, content) => ipcRenderer.invoke('sigil:overwrite-project', { filePath, content }),
  openProject: (title) => ipcRenderer.invoke('sigil:open-project', { title }),
  openImage: (title) => ipcRenderer.invoke('sigil:open-image', { title }),
  exportSvg: (svgContent, suggestedName, title) => ipcRenderer.invoke('sigil:export-svg', { svgContent, suggestedName, title }),
  exportPng: (dataUrl, suggestedName, title) => ipcRenderer.invoke('sigil:export-png', { dataUrl, suggestedName, title }),
  setTitlebarTheme: (theme) => ipcRenderer.invoke('sigil:set-titlebar-theme', { theme }),
});
