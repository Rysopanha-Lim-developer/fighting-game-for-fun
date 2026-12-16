// The only thing the page gets from the native shell: a way to quit (menu item QUIT).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lanternNative', { quit: () => ipcRenderer.send('quit') });
