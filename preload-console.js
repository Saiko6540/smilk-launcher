const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('consoleApi', {
  onAppearance: (callback) => {
    const listener = (_event, appearance) => callback(appearance);
    ipcRenderer.on('console-appearance', listener);
    return () => ipcRenderer.removeListener('console-appearance', listener);
  },
  onLog: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('console-log', listener);
    return () => ipcRenderer.removeListener('console-log', listener);
  },
  minimizeWindow: () => ipcRenderer.send('console-window-minimize'),
  closeWindow: () => ipcRenderer.send('console-window-close')
});
