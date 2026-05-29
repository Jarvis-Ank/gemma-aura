const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const { LMStudioClient } = require('./lm-studio-client');

let mainWindow = null;
let tray = null;
const lmClient = new LMStudioClient();

// ─── Window ──────────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 780,
    height: 520,
    minWidth: 600,
    minHeight: 400,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: false,
    resizable: true,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false, // needed for loading local model files
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.on('close', (e) => {
    e.preventDefault();
    mainWindow.hide(); // hide to tray, keep listening
  });

  // Always open DevTools so renderer errors are visible
  mainWindow.webContents.openDevTools({ mode: 'detach' });
}

// ─── Tray ─────────────────────────────────────────────────────────────────────

function createTray() {
  const iconPath = path.join(__dirname, '..', 'assets', 'tray-icon.png');
  const icon = nativeImage.createFromPath(iconPath);
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show Aura', click: () => { mainWindow?.show(); mainWindow?.focus(); } },
    { label: 'Always on Top', type: 'checkbox', checked: false, click: (item) => mainWindow?.setAlwaysOnTop(item.checked) },
    { type: 'separator' },
    { label: 'Quit', click: () => { app.quit(); } },
  ]);

  tray.setToolTip('Aura — Listening');
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => { mainWindow?.show(); mainWindow?.focus(); });
}

// ─── LM Studio Health Check ───────────────────────────────────────────────────

async function checkLMStudio() {
  try {
    const ok = await lmClient.healthCheck();
    console.log({ ok }, 'LM Studio health check');
    return ok;
  } catch (err) {
    console.error({ error: err.message }, 'LM Studio not reachable');
    return false;
  }
}

// ─── IPC Handlers ─────────────────────────────────────────────────────────────

ipcMain.handle('lm-health-check', async () => {
  return await checkLMStudio();
});

ipcMain.handle('classify-mode', async (_event, transcript) => {
  try {
    return await lmClient.classifyMode(transcript);
  } catch (err) {
    console.error({ error: err.message }, 'classifyMode failed');
    return { mode: 'CHAT', tone: 'neutral' };
  }
});

// Streaming: main process forwards token chunks back to renderer
ipcMain.on('stream-chat', async (event, { transcript, history, mode, tone }) => {
  try {
    await lmClient.streamChat(transcript, history, mode, tone, (token) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send('stream-token', token);
      }
    });
    if (!event.sender.isDestroyed()) {
      event.sender.send('stream-done');
    }
  } catch (err) {
    console.error({ error: err.message }, 'streamChat failed');
    if (!event.sender.isDestroyed()) {
      event.sender.send('stream-error', err.message);
    }
  }
});

ipcMain.on('window-minimize', () => mainWindow?.minimize());
ipcMain.on('window-close', () => mainWindow?.hide());
ipcMain.on('window-drag', (_event, { deltaX, deltaY }) => {
  if (!mainWindow) return;
  const [x, y] = mainWindow.getPosition();
  mainWindow.setPosition(x + deltaX, y + deltaY);
});

// ─── App Lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  createWindow();
  createTray();
  await checkLMStudio();
});

app.on('window-all-closed', (e) => {
  e.preventDefault(); // keep running when window closed
});

app.on('before-quit', () => {
  if (tray) tray.destroy();
});
