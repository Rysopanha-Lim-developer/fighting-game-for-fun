// Native desktop shell (Electron). The game itself is the same Vite build the browser gets;
// this file only opens it in a full-screen window with its own GPU-accelerated Chromium.
const { app, BrowserWindow, ipcMain, Menu, net, protocol } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// --- smoothness ---
// Use the GPU even when Chromium's driver blocklist is unsure (common on Linux laptops),
// and never slow the game down when the window loses focus.
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('ozone-platform-hint', 'auto'); // native Wayland on Ubuntu, X11 elsewhere

// The built game is served from app://game/ (a real origin, so localStorage and ES modules work).
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const DIST = path.join(__dirname, '..', 'dist');
const DEV_URL = process.env.LANTERN_DEV_URL; // set by `npm run app:dev` to use the Vite dev server

// Remember windowed vs full screen between launches.
const settingsFile = () => path.join(app.getPath('userData'), 'window.json');
function loadSettings() {
  try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return { fullscreen: true }; }
}
function saveSettings(s) {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(s)); } catch { /* not critical */ }
}

if (!app.requestSingleInstanceLock()) app.quit();

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(DIST, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
    if (!file.startsWith(DIST + path.sep)) return new Response('not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  Menu.setApplicationMenu(null);
  const settings = loadSettings();
  const win = new BrowserWindow({
    width: 1344,
    height: 800,
    minWidth: 384,
    minHeight: 224,
    fullscreen: !!settings.fullscreen,
    backgroundColor: '#07060f',
    title: 'Lantern Fist',
    icon: path.join(__dirname, 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      backgroundThrottling: false,
      contextIsolation: true,
      sandbox: true,
      spellcheck: false,
    },
  });
  win.once('ready-to-show', () => { win.show(); win.focus(); });

  const setFull = (on) => { win.setFullScreen(on); saveSettings({ ...settings, fullscreen: on }); settings.fullscreen = on; };
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { e.preventDefault(); setFull(!win.isFullScreen()); }
    if (DEV_URL && input.key === 'F12') win.webContents.toggleDevTools();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); // no stray browser windows
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  win.loadURL(DEV_URL || 'app://game/index.html');

  // LANTERN_GPU_REPORT=1 npm run app: print GPU status and 6 s of frame timings, then quit.
  if (process.env.LANTERN_GPU_REPORT) {
    win.webContents.once('did-finish-load', async () => {
      console.log('GPU features:', JSON.stringify(app.getGPUFeatureStatus()));
      const r = await win.webContents.executeJavaScript(`new Promise((done) => {
        const d = []; let last = 0; const end = performance.now() + 9000;
        const f = (t) => { if (last) d.push(t - last); last = t; t < end ? requestAnimationFrame(f) : done(d); };
        setTimeout(() => requestAnimationFrame(f), 3000);
      })`);
      const s = [...r].sort((a, b) => a - b), pct = (p) => s[Math.floor(p * (s.length - 1))].toFixed(2);
      console.log(`frames ${r.length}  median ${pct(0.5)}ms  p99 ${pct(0.99)}ms  max ${pct(1)}ms  over 25ms: ${r.filter((x) => x > 25).length}`);
      app.quit();
    });
  }
});

app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
app.on('window-all-closed', () => app.quit());
ipcMain.on('quit', () => app.quit());
