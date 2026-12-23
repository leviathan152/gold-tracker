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
    backupWrite(json) {
        return ipcRenderer.invoke('backup-write', json);
    },
    backupStatus() {
        return ipcRenderer.invoke('backup-status');
    },
    backupList() {
        return ipcRenderer.invoke('backup-list');
    },
    backupRead(name) {
        return ipcRenderer.invoke('backup-read', name);
    },
    backupOpen() {
        return ipcRenderer.invoke('backup-open');
    }
});
