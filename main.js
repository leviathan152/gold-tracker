const { app, BrowserWindow, Menu, Tray, nativeImage, ipcMain, Notification, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let win = null;
const trayMap = new Map();
let trayOrder = [];
let alertSig = '';

const iconCache = new Map();
let blinkOn = true;
let blinkTimer = null;
const itemById = new Map();

function loadIcon(name) {
    if (iconCache.has(name)) return iconCache.get(name);
    const image = nativeImage.createFromPath(path.join(__dirname, 'build', name + '.png'));
    const icon = image.isEmpty() ? nativeImage.createEmpty() : image;
    iconCache.set(name, icon);
    return icon;
}

function iconFor(item) {
    if (item.mark === 'alert') return loadIcon(blinkOn ? 'trayDot' : 'trayDotDim');
    if (item.mark === 'gold') return loadIcon('trayGold');
    if (item.mark === 'stock') return loadIcon('trayStock');
    return loadIcon('trayFlat');
}

function shownTitle(item) {
    return item.title;
}

function pctText(pct, privacy) {
    if (privacy) return '****';
    const n = Number(pct);
    if (!Number.isFinite(n)) return '--';
    const sign = n > 0 ? '+' : '';
    return sign + n.toFixed(1) + '%';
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

function openAlerts() {
    showWindow();
    if (win && win.webContents) win.webContents.send('open-alerts');
}

function applyTheme() {
    if (!win) return;
    win.setBackgroundColor('#ffffff');
}

function destroyTrays() {
    trayMap.forEach((tray) => tray.destroy());
    trayMap.clear();
    trayOrder = [];
}

function bindTray(tray, item) {
    tray.setImage(iconFor(item));
    tray.setTitle(shownTitle(item));
    tray.setToolTip(item.tip || item.title);
    const menu = [{ label: item.tip || item.title, enabled: false }];
    (item.lines || []).forEach((line) => menu.push({ label: line, enabled: false }));
    menu.push({ type: 'separator' });
    if (item.openAlerts) menu.push({ label: '查看再投入提醒', click: () => openAlerts() });
    menu.push({ label: '打開資產管理', click: () => showWindow() });
    menu.push({ type: 'separator' });
    menu.push({ label: '結束', click: () => { app.isQuitting = true; app.quit(); } });
    tray.setContextMenu(Menu.buildFromTemplate(menu));
    tray.removeAllListeners('click');
    tray.on('click', () => {
        if (item.openAlerts) openAlerts();
        else showWindow();
    });
}

function paintBlink() {
    const tray = trayMap.get('reinvest');
    const item = itemById.get('reinvest');
    if (!tray || !item) return;
    tray.setImage(iconFor(item));
    tray.setTitle(shownTitle(item));
}

function ensureBlink() {
    if (trayMap.has('reinvest')) {
        if (!blinkTimer) {
            blinkTimer = setInterval(() => {
                blinkOn = !blinkOn;
                paintBlink();
            }, 520);
        }
        paintBlink();
        return;
    }
    if (blinkTimer) {
        clearInterval(blinkTimer);
        blinkTimer = null;
        blinkOn = true;
    }
}

function syncTrays(items) {
    itemById.clear();
    items.forEach((item) => itemById.set(item.id, item));
    const ids = items.map((item) => item.id);
    const same = ids.length === trayOrder.length && ids.every((id, i) => id === trayOrder[i]);
    if (!same) {
        destroyTrays();
        items.forEach((item) => {
            const tray = new Tray(iconFor(item));
            trayMap.set(item.id, tray);
            trayOrder.push(item.id);
        });
    }
    items.forEach((item) => {
        const tray = trayMap.get(item.id);
        if (tray) bindTray(tray, item);
    });
    ensureBlink();
}

function notifyReinvest(alerts) {
    const sig = alerts.map((item) => item.code).join(',');
    if (!alerts.length) {
        alertSig = '';
        return;
    }
    if (sig === alertSig) return;
    alertSig = sig;
    if (!Notification.isSupported()) return;
    const body = alerts.map((item) => item.code + '  ' + item.text).join('\n');
    const note = new Notification({ title: '請再投入', body });
    note.on('click', () => openAlerts());
    note.show();
}

function itemsFromStatus(status) {
    const privacy = !!(status && status.privacy);
    const stocks = Array.isArray(status && status.stocks) ? status.stocks : [];
    const alerts = Array.isArray(status && status.alerts) ? status.alerts : [];
    const gold = status && status.gold;
    const items = [];
    if (gold) {
        items.push({
            id: 'gold',
            mark: 'gold',
            title: '金 ' + pctText(gold.pct, privacy),
            tip: '黃金獲利 ' + pctText(gold.pct, privacy)
        });
    }
    stocks.slice().reverse().forEach((row) => {
        const code = String(row.code || '').toUpperCase();
        if (!code) return;
        items.push({
            id: 'stock:' + code,
            mark: 'stock',
            title: code + ' ' + pctText(row.pct, privacy),
            tip: code + ' 獲利 ' + pctText(row.pct, privacy)
        });
    });
    if (alerts.length) {
        const title = alerts.length === 1 ? ('再投入 ' + alerts[0].code) : ('再投入 ' + alerts.length);
        items.push({
            id: 'reinvest',
            mark: 'alert',
            title,
            tip: '股息請再投入',
            openAlerts: true,
            lines: alerts.map((item) => item.code + '  ' + String(item.text || '請再投入').slice(0, 48))
        });
    }
    if (!items.length) {
        items.push({ id: 'idle', mark: 'flat', title: '資產', tip: '資產管理' });
    }
    return items;
}

function createWindow() {
    win = new BrowserWindow({
        width: 1280,
        height: 820,
        minWidth: 1040,
        minHeight: 680,
        show: false,
        title: '資產管理',
        backgroundColor: '#ffffff',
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
    win.webContents.on('dom-ready', () => {
        win.webContents.executeJavaScript('document.documentElement.dataset.theme')
            .then((theme) => applyTheme(theme))
            .catch(() => {});
    });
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
        syncTrays(itemsFromStatus(null));
        createWindow();
        app.on('activate', () => showWindow());
    });
}

ipcMain.on('mac-status', (_event, next) => {
    const alerts = Array.isArray(next && next.alerts) ? next.alerts : [];
    syncTrays(itemsFromStatus(next || {}));
    notifyReinvest(alerts);
});

ipcMain.on('mac-theme', (_event, theme) => applyTheme(theme));

function liveQuoteCode(code) {
    return String(code || '').toUpperCase().replace(/\.TW$|\.TWO$/i, '').trim();
}

async function fetchTwLiveQuote(code) {
    const c = liveQuoteCode(code);
    if (!/^[0-9]{4,6}[A-Z0-9]?$/.test(c)) return null;
    for (const ex of ['tse', 'otc']) {
        const url = 'https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=' + ex + '_' + c + '.tw&json=1&delay=0';
        try {
            const res = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0',
                    Referer: 'https://mis.twse.com.tw/stock/index.jsp'
                }
            });
            if (!res.ok) continue;
            const data = await res.json();
            const row = data && Array.isArray(data.msgArray) ? data.msgArray[0] : null;
            if (!row || String(row.c || '').toUpperCase() !== c) continue;
            const price = Number(row.z);
            if (!(price > 0)) continue;
            const d = String(row.d || '');
            const asOf = d.length === 8 ? (d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8)) : '';
            return { price, asOf, tradeTime: String(row.t || ''), source: 'twse' };
        } catch (e) { /* 下一個市場 */ }
    }
    return null;
}

ipcMain.handle('quote', (_event, code) => fetchTwLiveQuote(code));

function backupDir() {
    const dir = path.join(app.getPath('documents'), '資產管理備份');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
}

function backupNameOk(name) {
    return /^資產管理_(自動備份_\d{4}-\d{2}-\d{2}|最新)\.json$/.test(String(name || ''));
}

function backupStamp() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function listBackupFiles() {
    const dir = backupDir();
    return fs.readdirSync(dir)
        .filter((name) => backupNameOk(name))
        .map((name) => {
            const full = path.join(dir, name);
            const st = fs.statSync(full);
            return { name, at: st.mtimeMs, bytes: st.size };
        })
        .sort((a, b) => b.at - a.at);
}

ipcMain.handle('backup-write', (_event, json) => {
    if (typeof json !== 'string' || json.length < 2 || json.length > 20000000) {
        throw new Error('備份內容無效');
    }
    JSON.parse(json);
    const dir = backupDir();
    const day = path.join(dir, '資產管理_自動備份_' + backupStamp() + '.json');
    const latest = path.join(dir, '資產管理_最新.json');
    [day, latest].forEach((file) => {
        const tmp = file + '.tmp';
        fs.writeFileSync(tmp, json, 'utf8');
        fs.renameSync(tmp, file);
    });
    const dated = fs.readdirSync(dir).filter((name) => /^資產管理_自動備份_\d{4}-\d{2}-\d{2}\.json$/.test(name)).sort();
    while (dated.length > 30) fs.unlinkSync(path.join(dir, dated.shift()));
    const st = fs.statSync(day);
    return { ok: true, dir, at: st.mtimeMs, count: dated.length };
});

ipcMain.handle('backup-status', () => {
    const dir = backupDir();
    const files = listBackupFiles();
    const latest = files[0] || null;
    return { dir, at: latest ? latest.at : 0, count: files.filter((f) => f.name !== '資產管理_最新.json').length };
});

ipcMain.handle('backup-list', () => listBackupFiles().filter((f) => f.name !== '資產管理_最新.json').slice(0, 8));

ipcMain.handle('backup-read', (_event, name) => {
    const base = path.basename(String(name || ''));
    if (!backupNameOk(base)) throw new Error('備份檔名不對');
    return fs.readFileSync(path.join(backupDir(), base), 'utf8');
});

ipcMain.handle('backup-open', () => shell.openPath(backupDir()));
