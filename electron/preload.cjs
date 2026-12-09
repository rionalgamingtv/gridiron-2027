const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gridironDesktop', {
  isDesktopApp: true,
  platform: process.platform,
  setFullscreen: (flag) => ipcRenderer.invoke('set-fullscreen', Boolean(flag)),
  getFullscreen: () => ipcRenderer.invoke('get-fullscreen'),
  onFullscreenChange: (callback) => {
    const handler = (_event, isFull) => callback(Boolean(isFull));
    ipcRenderer.on('fullscreen-changed', handler);
    return () => ipcRenderer.removeListener('fullscreen-changed', handler);
  },
});
