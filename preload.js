const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('macShell', {
    setStatus(status) {
        ipcRenderer.send('mac-status', status || {});
    },
    setTheme() {
        ipcRenderer.send('mac-theme', 'light');
    },
    onOpenAlerts(callback) {
        ipcRenderer.on('open-alerts', () => {
            if (typeof callback === 'function') callback();
        });
    },
    quote(code) {
        return ipcRenderer.invoke('quote', code);
    },
    quoteBatch(codes) {
        return ipcRenderer.invoke('quote-batch', codes);
    },
    fetchText(url) {
        return ipcRenderer.invoke('fetch-text', url);
    }
});
