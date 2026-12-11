const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('macShell', {
    setStatus(status) {
        ipcRenderer.send('mac-status', status || {});
    },
    setTheme(theme) {
        ipcRenderer.send('mac-theme', theme === 'light' ? 'light' : 'dark');
    },
    onOpenAlerts(callback) {
        ipcRenderer.on('open-alerts', () => {
            if (typeof callback === 'function') callback();
        });
    },
    quote(code) {
        return ipcRenderer.invoke('quote', code);
    }
});
