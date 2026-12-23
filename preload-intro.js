const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('intro', {
  ready: () => ipcRenderer.send('intro-ready'),
  landed: () => ipcRenderer.send('intro-landed'),
  grown: () => ipcRenderer.send('intro-grown'),
  done: () => ipcRenderer.send('intro-done'),
  onStart: (callback) => ipcRenderer.once('intro-start', () => callback()),
  onOpen: (callback) => ipcRenderer.once('intro-open', (_event, picture) => callback(picture)),
  onSwap: (callback) => ipcRenderer.once('intro-swap', () => callback())
});
