/* График нарядов — оболочка приложения (Electron).
   Заставка показывается сразу, основное окно грузится в фоне и подменяет её, когда готово. */
const { app, BrowserWindow, Menu, screen, shell } = require('electron');
const path = require('path');

/* ---- настройки ---- */
const MIN_SPLASH_MS = 3500;    // минимум, сколько показывать заставку (чтобы успели смениться пейзажи); 0 — сразу как будет готово
const MAX_WAIT_MS   = 20000;   // если страница вдруг не загрузилась — всё равно показать окно
const APP_TITLE     = 'График нарядов — Version 2.0';
const ICON          = path.join(__dirname, 'build', 'icon.ico');

let splash = null, win = null, t0 = 0, mainReady = false, revealed = false;

function createSplash() {
  splash = new BrowserWindow({
    width: 800, height: 500,
    frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    center: true, show: false, skipTaskbar: true, alwaysOnTop: true,
    backgroundColor: '#0b1a10',
    icon: ICON,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  splash.setMenuBarVisibility(false);
  splash.once('ready-to-show', () => { splash.show(); createMain(); });
  splash.loadFile(path.join(__dirname, 'splash', 'splash.html'));
  setTimeout(createMain, 1500);   // подстраховка, если ready-to-show заставки не сработает
}

function createMain() {
  if (win) return;
  const wa = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1500, wa.width), height: Math.min(950, wa.height),
    minWidth: 900, minHeight: 600,
    show: false, title: APP_TITLE, icon: ICON,
    backgroundColor: '#f1f8ec', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  win.on('page-title-updated', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); }
  });
  win.once('ready-to-show', () => { mainReady = true; reveal(); });
  win.webContents.on('did-fail-load', () => { mainReady = true; reveal(); });
  win.loadFile(path.join(__dirname, 'app', 'grafik.html'));
  setTimeout(() => { mainReady = true; reveal(); }, MAX_WAIT_MS);
}

function reveal() {
  if (revealed || !mainReady || !win) return;
  revealed = true;
  const wait = Math.max(0, MIN_SPLASH_MS - (Date.now() - t0));
  setTimeout(() => {
    if (win) { win.show(); win.focus(); }
    if (splash && !splash.isDestroyed()) splash.destroy();
    splash = null;
  }, wait);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();   // второй запуск не нужен — окно уже открыто
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.setAppUserModelId('ru.tdtunion.grafik');
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    t0 = Date.now();
    createSplash();
  });
  app.on('window-all-closed', () => app.quit());
}
