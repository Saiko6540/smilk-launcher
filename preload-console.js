const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('consoleApi', {
  onWinter: (callback) => {
    const listener = (_event, enabled) => callback(enabled);
    ipcRenderer.on('console-winter', listener);
    return () => ipcRenderer.removeListener('console-winter', listener);
  },
  onLog: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('console-log', listener);
    return () => ipcRenderer.removeListener('console-log', listener);
  },
  minimizeWindow: () => ipcRenderer.send('console-window-minimize'),
  closeWindow: () => ipcRenderer.send('console-window-close')
});
