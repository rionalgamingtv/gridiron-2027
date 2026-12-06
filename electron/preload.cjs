const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('gridironDesktop', {
  isDesktopApp: true,
  platform: process.platform,
});
