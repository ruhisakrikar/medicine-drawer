const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('store', {
  load: () => ipcRenderer.invoke('store:load'),
  save: (data) => ipcRenderer.invoke('store:save', data),
  saveSync: (data) => ipcRenderer.sendSync('store:saveSync', data),
  exportBackup: () => ipcRenderer.invoke('store:export'),
  importBackup: () => ipcRenderer.invoke('store:import'),
  reveal: () => ipcRenderer.invoke('store:reveal'),
  platform: process.platform,
});
