const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  savePDF: (defaultName) => ipcRenderer.invoke('mpower:save-pdf', defaultName),
  saveFile: (payload) => ipcRenderer.invoke('mpower:save-file', payload),
  print: () => ipcRenderer.invoke('mpower:print'),
  dbLoad: () => ipcRenderer.invoke('mpower:db-load'),
  dbSave: (payload) => ipcRenderer.invoke('mpower:db-save', payload),
  dbInfo: () => ipcRenderer.invoke('mpower:db-info'),
});
