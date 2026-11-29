const { contextBridge, ipcRenderer } = require('electron');

// Expose safe, isolated desktop platform capabilities
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  version: process.versions.electron,
  openExternal: (url) => {
    ipcRenderer.send('open-external', url);
  },
});
