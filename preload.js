const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('macShell', {
    setStatus(status) {
        ipcRenderer.send('mac-status', status || {});
    }
});
