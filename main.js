const { app, BrowserWindow, Menu, Tray, nativeImage, ipcMain } = require('electron');
const path = require('path');

let win = null;
let tray = null;
let status = { worth: '', gold: '', perf: '' };

function trayTitle(goldText) {
    const raw = String(goldText || '').split('/')[0].trim();
    if (!raw || raw === '--' || raw.includes('*')) return '資產';
    const digits = raw.replace(/[^\d.]/g, '');
    const n = Number(digits);
    if (!digits || !Number.isFinite(n) || n <= 0) return '資產';
    return '金 ' + Math.round(n).toLocaleString('zh-TW');
}

function showWindow() {
    if (!win) {
        createWindow();
        return;
    }
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
}

function refreshTray() {
    if (!tray) return;
    tray.setTitle(trayTitle(status.gold));
    const worth = status.worth && status.worth !== '--' ? status.worth : '--';
    const perf = status.perf && status.perf !== '--' ? status.perf : '--';
    const gold = status.gold && status.gold !== '--' ? status.gold : '--';
    tray.setToolTip('資產管理');
    tray.setContextMenu(Menu.buildFromTemplate([
        { label: '總資產  ' + worth, enabled: false },
        { label: '報酬率  ' + perf, enabled: false },
        { label: '金價／公克  ' + gold, enabled: false },
        { type: 'separator' },
        { label: '打開資產管理', click: () => showWindow() },
        { type: 'separator' },
        { label: '結束', click: () => { app.isQuitting = true; app.quit(); } }
    ]));
}

function createTray() {
    const icon = nativeImage.createFromPath(path.join(__dirname, 'build', 'trayTemplate.png'));
    icon.setTemplateImage(true);
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
    tray.on('click', () => showWindow());
    refreshTray();
}

function createWindow() {
    win = new BrowserWindow({
        width: 1280,
        height: 820,
        minWidth: 1040,
        minHeight: 680,
        show: false,
        title: '資產管理',
        backgroundColor: '#1c1c1e',
        titleBarStyle: 'hiddenInset',
        trafficLightPosition: { x: 16, y: 18 },
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });
    win.loadFile(path.join(__dirname, 'index.html'));
    win.once('ready-to-show', () => win.show());
    win.on('close', (event) => {
        if (!app.isQuitting) {
            event.preventDefault();
            win.hide();
        }
    });
    win.on('closed', () => { win = null; });
}

function installMenu() {
    const template = [
        {
            label: '資產管理',
            submenu: [
                { role: 'about', label: '關於資產管理' },
                { type: 'separator' },
                { role: 'hide', label: '隱藏資產管理' },
                { role: 'hideOthers', label: '隱藏其他' },
                { role: 'unhide', label: '全部顯示' },
                { type: 'separator' },
                { role: 'quit', label: '結束資產管理' }
            ]
        },
        {
            label: '編輯',
            submenu: [
                { role: 'undo', label: '還原' },
                { role: 'redo', label: '重做' },
                { type: 'separator' },
                { role: 'cut', label: '剪下' },
                { role: 'copy', label: '拷貝' },
                { role: 'paste', label: '貼上' },
                { role: 'selectAll', label: '全選' }
            ]
        },
        {
            label: '視窗',
            submenu: [
                { role: 'minimize', label: '最小化' },
                { role: 'zoom', label: '縮放' },
                { role: 'close', label: '關閉' },
                { type: 'separator' },
                { label: '打開主視窗', click: () => showWindow() }
            ]
        }
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
    app.quit();
} else {
    app.on('second-instance', () => showWindow());
    app.on('before-quit', () => { app.isQuitting = true; });
    app.whenReady().then(() => {
        installMenu();
        createTray();
        createWindow();
        app.on('activate', () => showWindow());
    });
}

ipcMain.on('mac-status', (_event, next) => {
    status = {
        worth: next && next.worth ? String(next.worth) : '',
        gold: next && next.gold ? String(next.gold) : '',
        perf: next && next.perf ? String(next.perf) : ''
    };
    refreshTray();
});
