const { app, BrowserWindow, Menu, dialog } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // every 6 hours while running

// Checks GitHub Releases (see "publish" in package.json) for a newer version,
// downloads it in the background, then offers to restart. Works for the NSIS
// installer build only; the portable .exe cannot replace itself.
function setupAutoUpdates(win) {
  if (!app.isPackaged) return;
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    console.log('[updater] portable build: auto-update disabled');
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // "Later" still installs on next quit

  autoUpdater.on('error', (err) => {
    // Offline or GitHub unreachable: stay quiet, try again on the next check.
    console.warn('[updater]', err == null ? 'unknown error' : err.message);
  });

  autoUpdater.on('update-downloaded', async (info) => {
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      title: 'GSCalc update ready',
      message: `GSCalc ${info.version} has been downloaded.`,
      detail: `You are running ${app.getVersion()}. Restart now to install it, or it will be installed the next time you close GSCalc.`,
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      setImmediate(() => autoUpdater.quitAndInstall());
    }
  });

  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 5000);
  setInterval(check, UPDATE_CHECK_INTERVAL_MS);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0a0d14',
    title: 'GSCalc — Terminal Calculator',
    icon: path.join(__dirname, '../dist/favicon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    autoHideMenuBar: true,
  });

  Menu.setApplicationMenu(null);

  // In production, load the built index.html from dist
  const indexPath = path.join(__dirname, '../dist/index.html');
  win.loadFile(indexPath);
  return win;
}

app.whenReady().then(() => {
  const win = createWindow();
  setupAutoUpdates(win);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
