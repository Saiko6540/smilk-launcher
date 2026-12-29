const { app, BrowserWindow, ipcMain, dialog, shell, screen, systemPreferences, nativeTheme } = require('electron');

// Only one launcher may run. Asking for the lock also tells the running copy to
// come forward. This stays first, so a second copy never touches the log or settings.
if (!app.requestSingleInstanceLock()) {
  app.exit(0);
  return;
}

const path = require('path');
const fs = require('fs');
const { checkAndInstallUpdate, resolveGitHubBranchModpack } = require('./updater');
const { launchMinecraft, repairProfile } = require('./launcher');
const { PACKS_WITH_SHADERS, getPackBuiltinModsInfo, checkModpackIntegrity } = require('./mod-helper');
const { autoUpdater } = require('electron-updater');
const DiscordRPC = require('discord-rpc');
const { resolveSeason } = require('./season');
const { shouldPlayIntro, readLastShown, markShown, startIntro } = require('./santa-intro');

// --- Discord RPC Setup ---
const clientId = '1525456449440845904'; // User provided Client ID
let rpc, lastActivity, activitySeason;
const startTimestamp = new Date();

function initDiscordRPC() {
  if (!clientId || clientId === '') return;

  DiscordRPC.register(clientId);
  rpc = new DiscordRPC.Client({ transport: 'ipc' });

  rpc.on('ready', () => {
    setDiscordActivity({ details: 'In Menu', state: 'Choosing modpack' });
    console.log('Discord RPC started');
  });

  rpc.login({ clientId }).catch(e => console.error('Discord RPC failed:', e.message));
}

let bellaSelected = false;

function syncConsoleAppearance(season) {
  if (consoleWindow && !consoleWindow.isDestroyed()) {
    consoleWindow.webContents.send('console-appearance', { winter: season === 'new-year', bella: bellaSelected });
  }
}

function syncSeason(theme) {
  syncConsoleAppearance(theme);
  if (lastActivity && activitySeason !== theme) setDiscordActivity(lastActivity, theme);
}

function setDiscordActivity(data, season = resolveSeason()) {
  if (!rpc) return;
  try {
    lastActivity = data;
    activitySeason = season;
    let details = data.details;
    const badge = season === 'new-year' ? '🎄' : season === 'halloween' ? '🎃' : '';
    if (badge && details && !details.startsWith(badge)) details = badge + ' ' + details;
    rpc.setActivity({
      details,
      state: data.state,
      startTimestamp,
      largeImageKey: 'icon',
      largeImageText: 'smilk launcher',
      instance: false,
    }).catch(e => console.error('SetActivity Error:', e));
  } catch (e) {
    console.error('setDiscordActivity try/catch Error:', e);
  }
}
// -------------------------

let mainWindow;
let consoleWindow;
let launcherShown = false;

app.on('second-instance', () => {
  // While it is still starting, the launcher is about to appear on its own.
  if (!mainWindow || mainWindow.isDestroyed() || !launcherShown) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  mainWindow.webContents.send('launcher-raised');
});
const userDataPath = app.getPath('userData');
const settingsPath = path.join(userDataPath, 'settings.json');
const logFilePath = path.join(userDataPath, 'launcher.log');
const defaultSettings = {
  nickname: 'Player',
  ramGb: 12,
  javaPath: '',
  jvmArgs: '-XX:+UseG1GC -XX:+UnlockExperimentalVMOptions -XX:MaxGCPauseMillis=100 -XX:+DisableExplicitGC',
  selectedPack: 'knf',
  mockMode: false, // Disabled by default for normal production play
  forceDiscreteGpu: true, // Forces discrete/dedicated GPU on Linux (PRIME) & Windows (DirectX UserGpuPreferences)
  colorMode: 'system',
  snowfall: true,
  addons: {}
};

// Default modpacks configuration
const modpacks = {
  pluto: {
    name: 'Pluto',
    mcVersion: '1.21.1',
    loader: 'neoforge-21.1.264',
    configUrl: 'https://github.com/ddidif/submarinemilkkk/tree/Pluto',
    mockConfig: {
      version: '1.8.1',
      minecraft: '1.21.1',
      loader: 'neoforge-21.1.264',
      mrpack_url: 'mock://pluto/pack.mrpack'
    }
  },
  knf: {
    name: 'Create KNF',
    mcVersion: '1.21.1',
    loader: 'neoforge-21.1.269',
    configUrl: 'https://github.com/ddidif/submarinemilkkk/tree/knf',
    mockConfig: {
      version: '1.1',
      minecraft: '1.21.1',
      loader: 'neoforge-21.1.269',
      mrpack_url: 'mock://knf/pack.mrpack'
    }
  }
};

// On Windows, even two animation frames can finish while Chromium is still
// presenting the empty surface. Sample just the title bar / sidebar boundary.
async function waitForLauncherPaint(win) {
  const strip = { x: 16, y: 0, width: 1, height: 64 };
  const deadline = performance.now() + 3000;
  while (!win.isDestroyed() && performance.now() < deadline) {
    const image = await win.webContents.capturePage(strip, { stayHidden: true });
    const pixels = image.toBitmap();
    // Any theme has a non-uniform strip. A blank surface has just one BGRA value.
    if (pixels.some((channel, i) => channel !== pixels[i % 4])) return;
    await new Promise(resolve => setTimeout(resolve, 16));
  }
}

function revealLauncher(win, fade) {
  if (!fade) return win.show();
  win.setOpacity(0);
  win.show();
  const start = performance.now();
  const timer = setInterval(() => {
    if (win.isDestroyed()) return clearInterval(timer);
    const progress = Math.min(1, (performance.now() - start) / 350);
    win.setOpacity(1 - (1 - progress) ** 2);
    if (progress === 1) clearInterval(timer);
  }, 16);
}

// Santa brings the launcher once a day during the New Year season.
// Run with --santa to see it again on the same day.
function prepareIntro(win) {
  try {
    const shownFile = path.join(userDataPath, 'intro.json');
    const play = shouldPlayIntro({
      season: resolveSeason(),
      lastShown: readLastShown(shownFile),
      platform: process.platform,
      reducedMotion: systemPreferences.getAnimationSettings().prefersReducedMotion,
      force: process.argv.includes('--santa')
    });
    if (!play) return null;
    return startIntro({
      BrowserWindow,
      screen,
      launcher: win,
      onOpen: () => markShown(shownFile),
      log: message => log('warn', message)
    });
  } catch (error) {
    log('warn', 'Intro unavailable: ' + error.message);
    return null;
  }
}

function createWindow() {
  const win = new BrowserWindow({
    show: false,
    width: 1050,
    height: 700,
    minWidth: 900,
    minHeight: 600,
    frame: false, // Turn off default OS frame
    title: 'smilk',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#0a0a0c',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow = win;
  launcherShown = false;
  win.once('show', () => { launcherShown = true; });
  const intro = prepareIntro(win);

  // A native ready-to-show event can precede the settings IPC and the first scene.
  const startupFailed = (error) => {
    if (win.isDestroyed() || win.isVisible()) return;
    log('error', 'Launcher startup failed: ' + error.message);
    dialog.showErrorBox('smilk', 'Unable to open the launcher. ' + error.message);
    win.destroy();
  };
  const watchdog = setTimeout(() => startupFailed(new Error('The interface did not respond.')), 30000);
  win.webContents.ipc.once('launcher-ready', async (_event, fade) => {
    if (process.platform === 'win32') {
      try {
        await waitForLauncherPaint(win);
      } catch (error) {
        if (!win.isDestroyed()) log('warn', 'Could not verify the first frame: ' + error.message);
      }
    }
    if (win.isDestroyed()) return;
    clearTimeout(watchdog);
    if (intro && await intro.deliver()) return;
    if (!win.isDestroyed()) revealLauncher(win, fade);
  });
  win.loadFile(path.join(__dirname, 'index.html')).catch(startupFailed);

  win.on('closed', () => {
    clearTimeout(watchdog);
    intro?.close();
    mainWindow = null;
    // Close console window when main window closes
    if (consoleWindow && !consoleWindow.isDestroyed()) {
      consoleWindow.close();
    }
  });

  log('info', 'Launcher started successfully');
  log('info', `Version: ${app.getVersion()} | Platform: ${process.platform}`);
  log('info', `Electron: ${process.versions.electron} | Node: ${process.versions.node}`);
}

function createConsoleWindow() {
  if (consoleWindow && !consoleWindow.isDestroyed()) {
    consoleWindow.focus();
    return;
  }

  consoleWindow = new BrowserWindow({
    width: 700,
    height: 500,
    minWidth: 500,
    minHeight: 300,
    frame: false,
    title: 'Launcher Debug Console',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#0c0c10',
    parent: mainWindow,
    webPreferences: {
      preload: path.join(__dirname, 'preload-console.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  consoleWindow.loadFile(path.join(__dirname, 'console.html'));

  consoleWindow.on('closed', () => {
    consoleWindow = null;
  });

  // Send buffered logs
  consoleWindow.webContents.on('did-finish-load', () => {
    syncSeason(resolveSeason());
    logBuffer.forEach(entry => {
      if (consoleWindow && !consoleWindow.isDestroyed()) {
        consoleWindow.webContents.send('console-log', entry);
      }
    });
  });
}

// === LOGGING SYSTEM ===
const logBuffer = [];
const MAX_LOG_BUFFER = 500;

// Initialize log file (clear old logs)
try {
  fs.writeFileSync(logFilePath, `=== LAUNCHER STARTED AT ${new Date().toISOString()} ===\n`, 'utf8');
} catch (e) { /* ignore */ }

function log(level, message) {
  const timestamp = new Date().toISOString();
  const entry = { level, message, timestamp };

  // Buffer for console window
  logBuffer.push(entry);
  if (logBuffer.length > MAX_LOG_BUFFER) logBuffer.shift();

  // Write to file asynchronously to avoid blocking main thread
  try {
    const logLine = `[${timestamp}] [${level.toUpperCase()}] ${message}\n`;
    fs.appendFile(logFilePath, logLine, 'utf8', () => {});
  } catch (e) { /* ignore file errors */ }

  // Send to console window if open
  if (consoleWindow && !consoleWindow.isDestroyed()) {
    consoleWindow.webContents.send('console-log', entry);
  }

  // Also stdout
  console.log(`[${level.toUpperCase()}] ${message}`);
}

app.whenReady().then(() => {
  // Set the scheme before any window or intro snapshot is created.
  applyColorMode(readSettings().colorMode);

  // Run in the main process so background tabs and a sleeping PC do not miss a change.
  let previousDate = new Date().toDateString();
  const refreshCalendar = () => {
    const date = new Date().toDateString();
    if (date === previousDate) return;
    previousDate = date;
    mainWindow?.webContents.send('calendar-changed');
    syncSeason(resolveSeason());
  };
  setInterval(refreshCalendar, 30000).unref();
  require('electron').powerMonitor.on('resume', refreshCalendar);

  // Clear HTTP/Image cache to prevent memory leaks over time
  const { session } = require('electron');
  session.defaultSession.clearCache().then(() => {
    console.log('Session cache cleared successfully to free memory');
  });

  createWindow();
  initDiscordRPC();

  // Check for auto-updates explicitly
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    if (mainWindow) mainWindow.webContents.send('app-update-state', { status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    log('info', 'App update available.');
    if (mainWindow) mainWindow.webContents.send('app-update-state', { status: 'available', version: info.version });
  });

  autoUpdater.on('update-not-available', (info) => {
    log('info', 'App update not available.');
    if (mainWindow) mainWindow.webContents.send('app-update-state', { status: 'not-available' });
  });

  autoUpdater.on('error', (err) => {
    log('error', 'Error in auto-updater: ' + err.message);
    if (mainWindow) mainWindow.webContents.send('app-update-state', { status: 'error', message: err.message });
  });

  autoUpdater.on('download-progress', (progressObj) => {
    if (mainWindow) mainWindow.webContents.send('app-update-state', {
      status: 'progress',
      percent: progressObj.percent,
      bytesPerSecond: progressObj.bytesPerSecond,
      transferred: progressObj.transferred,
      total: progressObj.total
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    log('info', 'App update downloaded. Ready to install.');
    if (mainWindow) mainWindow.webContents.send('app-update-state', { status: 'downloaded' });
  });

  // Start the check
  autoUpdater.checkForUpdates();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('install-app-update', () => {
  // On Linux the updated copy starts before this one has closed.
  app.releaseSingleInstanceLock();
  autoUpdater.quitAndInstall(false, true);
});

function normalizeColorMode(mode) {
  return ['light', 'dark', 'bella'].includes(mode) ? mode : 'system';
}

function applyColorMode(mode) {
  // Electron only accepts system, light or dark. Keep the artwork choice in settings.
  const bella = mode === 'bella';
  const source = bella ? 'dark' : mode;
  if (nativeTheme.themeSource !== source) nativeTheme.themeSource = source;
  if (bellaSelected !== bella) {
    bellaSelected = bella;
    syncConsoleAppearance(resolveSeason());
  }
}

function readSettings() {
  let loadedSettings = { ...defaultSettings };

  if (fs.existsSync(settingsPath)) {
    try {
      const data = fs.readFileSync(settingsPath, 'utf8');
      const loaded = JSON.parse(data);
      // Merge with defaults to ensure all keys exist
      loadedSettings = { ...defaultSettings, ...loaded };
    } catch (e) {
      console.error('Error loading settings, returning defaults:', e);
    }
  }

  if (!Object.hasOwn(modpacks, loadedSettings.selectedPack)) {
    loadedSettings.selectedPack = defaultSettings.selectedPack;
  }

  loadedSettings.colorMode = normalizeColorMode(loadedSettings.colorMode);
  delete loadedSettings.launcherTheme;
  return loadedSettings;
}

ipcMain.handle('load-settings', () => ({
  settings: readSettings(),
  systemMemoryGb: Math.floor(require('os').totalmem() / (1024 ** 3))
}));

// Save Settings IPC
ipcMain.handle('save-settings', (event, settings) => {
  try {
    settings.colorMode = normalizeColorMode(settings.colorMode);
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf8');
    applyColorMode(settings.colorMode);
    return { success: true };
  } catch (e) {
    console.error('Error saving settings:', e);
    return { success: false, error: e.message };
  }
});

// Reset Settings IPC
ipcMain.handle('reset-settings', () => {
  try {
    if (fs.existsSync(settingsPath)) {
      fs.unlinkSync(settingsPath);
    }
    applyColorMode(defaultSettings.colorMode);
    const os = require('os');
    const totalMemGb = Math.floor(os.totalmem() / (1024 * 1024 * 1024));
    return { success: true, settings: defaultSettings, systemMemoryGb: totalMemGb };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// Clear Instances IPC
ipcMain.handle('clear-instances', () => {
  try {
    const instancesDir = path.join(userDataPath, 'game_data', 'instances');
    if (fs.existsSync(instancesDir)) {
      fs.rmSync(instancesDir, { recursive: true, force: true });
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// Reset Pack Settings IPC
ipcMain.handle('reset-pack-settings', (event, packKey) => {
  try {
    const instancesDir = path.join(userDataPath, 'game_data', 'instances');
    const packDir = path.join(instancesDir, packKey);
    const optionsPath = path.join(packDir, 'options.txt');
    const legacyOptionsPath = path.join(packDir, '.minecraft', 'options.txt');
    if (fs.existsSync(optionsPath)) fs.unlinkSync(optionsPath);
    if (fs.existsSync(legacyOptionsPath)) fs.unlinkSync(legacyOptionsPath);
    
    // Reset shaders state in instance files and delete shader mods (skip packs that ship Iris themselves)
    if (!PACKS_WITH_SHADERS.has(packKey)) {
      const modsDir = path.join(packDir, 'mods');
      if (fs.existsSync(modsDir)) {
        const files = fs.readdirSync(modsDir);
        for (const file of files) {
          const nameLower = file.toLowerCase();
          if ((nameLower.startsWith('iris') || nameLower.startsWith('oculus')) && nameLower.endsWith('.jar') && !nameLower.includes('compat')) {
            try {
              fs.unlinkSync(path.join(modsDir, file));
              console.log(`Reset Pack Settings: Removed shader mod: ${file}`);
            } catch (e) {}
          }
        }
      }
    } else {
      const flwConfig = path.join(packDir, 'config', 'flywheel-client.toml');
      if (fs.existsSync(flwConfig)) {
        try {
          let flwContent = fs.readFileSync(flwConfig, 'utf8');
          if (!flwContent.includes('backend = "flywheel:instancing"')) {
            flwContent = flwContent.replace(/backend\s*=\s*".*"/g, 'backend = "flywheel:instancing"');
            fs.writeFileSync(flwConfig, flwContent, 'utf8');
          }
        } catch (e) {}
      }
    }
    const irisProp = path.join(packDir, 'config', 'iris.properties');
    if (fs.existsSync(irisProp)) {
      try {
        let irisContent = fs.readFileSync(irisProp, 'utf8');
        irisContent = irisContent.replace(/enableShaders\s*=\s*true/g, 'enableShaders=false');
        fs.writeFileSync(irisProp, irisContent, 'utf8');
      } catch (e) {}
    }
    const optiShaders = path.join(packDir, 'optionsshaders.txt');
    if (fs.existsSync(optiShaders)) {
      try {
        let optiContent = fs.readFileSync(optiShaders, 'utf8');
        optiContent = optiContent.replace(/shaderPack=.*/g, 'shaderPack=OFF');
        fs.writeFileSync(optiShaders, optiContent, 'utf8');
      } catch (e) {}
    }
    const localVer = path.join(packDir, 'local_version.json');
    if (fs.existsSync(localVer)) {
      try {
        const verData = JSON.parse(fs.readFileSync(localVer, 'utf8'));
        if (verData.addons) {
          verData.addons.shaders = false;
          fs.writeFileSync(localVer, JSON.stringify(verData, null, 2));
        }
      } catch (e) {}
    }

    // Also remove shaders and other addon settings from global config
    if (fs.existsSync(settingsPath)) {
      const data = fs.readFileSync(settingsPath, 'utf-8');
      const settings = JSON.parse(data);
      if (settings.addons && settings.addons[packKey]) {
        delete settings.addons[packKey];
        fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
      }
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// Delete Pack IPC
ipcMain.handle('delete-pack', (event, packKey) => {
  try {
    const instancesDir = path.join(userDataPath, 'game_data', 'instances');
    const packDir = path.join(instancesDir, packKey);
    if (fs.existsSync(packDir)) {
      fs.rmSync(packDir, { recursive: true, force: true });
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// Select Java path via file dialog
ipcMain.handle('select-java-path', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Java Executable',
    properties: ['openFile'],
    filters: [
      { name: 'Java Executable', extensions: ['exe', 'bin', '*'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('select-shaderpack-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Shaderpack (.zip)',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Shaderpack Archive', extensions: ['zip'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths;
  }
  return null;
});

ipcMain.handle('import-shaderpack', async (event, packKey, filePaths) => {
  try {
    const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
    const shaderpacksDir = path.join(instanceDir, 'shaderpacks');
    
    if (!fs.existsSync(shaderpacksDir)) {
      fs.mkdirSync(shaderpacksDir, { recursive: true });
    }
    
    const paths = Array.isArray(filePaths) ? filePaths : [filePaths];
    const imported = [];
    
    for (const fp of paths) {
      const filename = path.basename(fp);
      const destPath = path.join(shaderpacksDir, filename);
      fs.copyFileSync(fp, destPath);
      imported.push(filename);
    }
    
    return { success: true, imported };
  } catch (err) {
    console.error('Failed to import shaderpacks:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('get-installed-shaders', async (event, packKey) => {
  try {
    const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
    const shaderpacksDir = path.join(instanceDir, 'shaderpacks');
    if (!fs.existsSync(shaderpacksDir)) {
      return [];
    }
    const files = fs.readdirSync(shaderpacksDir);
    const shaderpacks = [];
    for (const file of files) {
      const fullPath = path.join(shaderpacksDir, file);
      if (file.endsWith('.zip') || fs.statSync(fullPath).isDirectory()) {
        shaderpacks.push(file);
      }
    }
    return shaderpacks;
  } catch (err) {
    console.error('Failed to get installed shaders:', err);
    return [];
  }
});

ipcMain.handle('delete-shaderpack', async (event, packKey, filename) => {
  try {
    const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
    const filePath = path.join(instanceDir, 'shaderpacks', filename);
    if (fs.existsSync(filePath)) {
      if (fs.statSync(filePath).isDirectory()) {
        fs.rmSync(filePath, { recursive: true, force: true });
      } else {
        fs.unlinkSync(filePath);
      }
      console.log(`Deleted shaderpack ${filename}`);
      return { success: true };
    }
    return { success: false, error: 'File not found' };
  } catch (err) {
    console.error('Failed to delete shaderpack:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('read-game-options', async (event, packKey) => {
  try {
    const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
    const configPath = path.join(instanceDir, 'local_version.json');
    if (!fs.existsSync(configPath)) {
      return { success: false, error: 'Modpack not installed' };
    }
    const optionsPath = path.join(instanceDir, 'options.txt');
    const resourcepacksDir = path.join(instanceDir, 'resourcepacks');

    const availableResourcePacks = [];
    if (fs.existsSync(resourcepacksDir)) {
      const files = fs.readdirSync(resourcepacksDir);
      for (const file of files) {
        const fullPath = path.join(resourcepacksDir, file);
        if (file.endsWith('.zip') || fs.statSync(fullPath).isDirectory()) {
          availableResourcePacks.push(file);
        }
      }
    }

    const options = {
      renderDistance: 12,
      enableVsync: true,
      fov: 0.0,
      mouseSensitivity: 0.5,
      guiScale: 0,
      maxFps: 260,
      soundCategory_master: 1.0,
      soundCategory_music: 1.0,
      fullscreen: false,
      resourcePacks: []
    };

    if (fs.existsSync(optionsPath)) {
      const content = fs.readFileSync(optionsPath, 'utf8');
      const lines = content.split(/\r?\n/);
      for (const line of lines) {
        const part = line.trim();
        if (!part || part.startsWith('#')) continue;
        const index = part.indexOf(':');
        if (index === -1) continue;
        
        const key = part.substring(0, index).trim();
        const val = part.substring(index + 1).trim();

        if (key === 'renderDistance') {
          options.renderDistance = parseInt(val, 10) || 12;
        } else if (key === 'enableVsync') {
          options.enableVsync = val === 'true';
        } else if (key === 'fov') {
          options.fov = parseFloat(val) || 0.0;
        } else if (key === 'mouseSensitivity') {
          options.mouseSensitivity = parseFloat(val) || 0.5;
        } else if (key === 'guiScale') {
          options.guiScale = parseInt(val, 10) || 0;
        } else if (key === 'maxFps') {
          options.maxFps = parseInt(val, 10) || 260;
        } else if (key === 'soundCategory_master') {
          options.soundCategory_master = parseFloat(val) || 1.0;
        } else if (key === 'soundCategory_music') {
          options.soundCategory_music = parseFloat(val) || 1.0;
        } else if (key === 'fullscreen') {
          options.fullscreen = val === 'true';
        } else if (key === 'resourcePacks') {
          try {
            options.resourcePacks = JSON.parse(val);
          } catch (e) {}
        }
      }
    }

    return { success: true, options, availableResourcePacks };
  } catch (err) {
    console.error('Failed to read game options:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('save-game-options', async (event, packKey, optionsObj) => {
  try {
    const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
    const optionsPath = path.join(instanceDir, 'options.txt');

    if (!fs.existsSync(instanceDir)) {
      fs.mkdirSync(instanceDir, { recursive: true });
    }

    let optionsMap = new Map();
    if (fs.existsSync(optionsPath)) {
      const content = fs.readFileSync(optionsPath, 'utf8');
      const lines = content.split(/\r?\n/);
      for (const line of lines) {
        const part = line.trim();
        if (!part) continue;
        const index = part.indexOf(':');
        if (index === -1) {
          optionsMap.set(part, null);
          continue;
        }
        const key = part.substring(0, index).trim();
        const val = part.substring(index + 1).trim();
        optionsMap.set(key, val);
      }
    }

    if (optionsObj.renderDistance !== undefined) {
      optionsMap.set('renderDistance', String(optionsObj.renderDistance));
    }
    if (optionsObj.enableVsync !== undefined) {
      optionsMap.set('enableVsync', String(optionsObj.enableVsync));
    }
    if (optionsObj.fov !== undefined) {
      optionsMap.set('fov', String(optionsObj.fov));
    }
    if (optionsObj.mouseSensitivity !== undefined) {
      optionsMap.set('mouseSensitivity', String(optionsObj.mouseSensitivity));
    }
    if (optionsObj.guiScale !== undefined) {
      optionsMap.set('guiScale', String(optionsObj.guiScale));
    }
    if (optionsObj.maxFps !== undefined) {
      optionsMap.set('maxFps', String(optionsObj.maxFps));
    }
    if (optionsObj.soundCategory_master !== undefined) {
      optionsMap.set('soundCategory_master', String(optionsObj.soundCategory_master));
    }
    if (optionsObj.soundCategory_music !== undefined) {
      optionsMap.set('soundCategory_music', String(optionsObj.soundCategory_music));
    }
    if (optionsObj.fullscreen !== undefined) {
      optionsMap.set('fullscreen', String(optionsObj.fullscreen));
    }
    if (optionsObj.resourcePacks !== undefined) {
      optionsMap.set('resourcePacks', JSON.stringify(optionsObj.resourcePacks));
    }

    let newContent = '';
    for (const [key, val] of optionsMap.entries()) {
      if (val === null) {
        newContent += key + '\n';
      } else {
        newContent += `${key}:${val}\n`;
      }
    }

    fs.writeFileSync(optionsPath, newContent, 'utf8');
    console.log(`Saved options.txt successfully for ${packKey}`);
    return { success: true };
  } catch (err) {
    console.error('Failed to save game options:', err);
    return { success: false, error: err.message };
  }
});

// Open website externally
ipcMain.on('open-website', () => {
  shell.openExternal('https://submarinemilk.netlify.app/');
});

// Open game directory externally
ipcMain.on('open-instances-dir', () => {
  const instancesDir = path.join(userDataPath, 'game_data', 'instances');
  if (!fs.existsSync(instancesDir)) {
    fs.mkdirSync(instancesDir, { recursive: true });
  }
  shell.openPath(instancesDir);
});

// Open shaders directory externally
ipcMain.on('open-shaders-dir', (event, packKey) => {
  const shadersDir = path.join(userDataPath, 'game_data', 'instances', packKey, 'shaderpacks');
  if (!fs.existsSync(shadersDir)) {
    fs.mkdirSync(shadersDir, { recursive: true });
  }
  shell.openPath(shadersDir);
});

// Open external link
ipcMain.on('open-external-link', (event, url) => {
  shell.openExternal(url);
});

// Window controls IPC
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

// Console window controls
ipcMain.on('open-console-window', () => {
  createConsoleWindow();
});

ipcMain.on('console-window-minimize', () => {
  if (consoleWindow && !consoleWindow.isDestroyed()) consoleWindow.minimize();
});

ipcMain.on('console-window-close', () => {
  if (consoleWindow && !consoleWindow.isDestroyed()) consoleWindow.close();
});

ipcMain.handle('get-app-version', () => app.getVersion());


// Check Updates IPC
ipcMain.handle('check-updates', async (event, packKey) => {
  const settings = fs.existsSync(settingsPath) ? JSON.parse(fs.readFileSync(settingsPath, 'utf8')) : defaultSettings;
  const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
  const localVersionFile = path.join(instanceDir, 'local_version.json');

  const pack = modpacks[packKey];
  if (!pack) throw new Error('Unknown modpack');

  let localVersion = 'none';
  let packVersion = null;
  let commitMessage = null;
  let mcVersion = null;
  let localConfig = null;

  if (fs.existsSync(localVersionFile)) {
    try {
      localConfig = JSON.parse(fs.readFileSync(localVersionFile, 'utf8'));
      localVersion = localConfig?.version || 'none';
      packVersion = localConfig?.packVersion;
      commitMessage = localConfig?.commitMessage;
      mcVersion = localConfig?.minecraft;
    } catch (e) { }
  }

  // Check mods integrity
  let modsMissing = false;
  let missingModsCount = 0;
  if (localConfig) {
    const integrity = checkModpackIntegrity(instanceDir);
    if (!integrity.intact && integrity.reason !== 'not_installed') {
      modsMissing = true;
      missingModsCount = integrity.missingCount;
    }
  }

  // Retroactive metadata fetch if version is present but user-facing version info is missing
  if (localConfig && !packVersion && !commitMessage) {
    const configUrl = pack.configUrl;
    if (configUrl && (configUrl.includes('github.com') || configUrl.includes('githubusercontent.com'))) {
      try {
        const repoMatch = configUrl.match(/(?:github\.com\/([^\/]+)\/([^\/]+)\/(?:raw|tree)\/([^\/]+))|(?:raw\.githubusercontent\.com\/([^\/]+)\/([^\/]+)\/([^\/]+))/);
        if (repoMatch) {
          const owner = repoMatch[1] || repoMatch[4];
          const repo = repoMatch[2] || repoMatch[5];
          const branch = repoMatch[3] || repoMatch[6];
          if (owner && repo && branch) {
            const resolved = await resolveGitHubBranchModpack(owner, repo, branch);
            if (resolved && resolved.commitMessage) {
              const remoteCommitMsg = resolved.commitMessage;
              commitMessage = remoteCommitMsg;
              localConfig.commitMessage = remoteCommitMsg;
              
              const cleanVerMatch = remoteCommitMsg.trim().match(/^v?(\d+\.\d+(?:\.\d+)?)$/i);
              if (cleanVerMatch) {
                packVersion = cleanVerMatch[1];
                localConfig.packVersion = cleanVerMatch[1];
              }
              
              fs.writeFileSync(localVersionFile, JSON.stringify(localConfig, null, 2), 'utf8');
              console.log(`Resolved missing commitMessage/packVersion retroactively for ${packKey} via Atom feed: ${remoteCommitMsg}`);
            }
          }
        }
      } catch (err) {
        console.warn(`Failed background metadata resolution for ${packKey}:`, err.message);
      }
    }
  }

  return {
    localVersion,
    packVersion,
    commitMessage,
    mcVersion: mcVersion || pack.mcVersion,
    remoteVersion: 'Checking...', // Will check via start-update
    mockMode: settings.mockMode,
    modsMissing,
    missingModsCount
  };
});

// Start Update IPC
ipcMain.handle('start-update', async (event, packKey) => {
  const settings = fs.existsSync(settingsPath) ? JSON.parse(fs.readFileSync(settingsPath, 'utf8')) : defaultSettings;
  const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
  const pack = modpacks[packKey];

  if (!pack) throw new Error('Unknown modpack');

  const sendProgress = (data) => {
    if (mainWindow) {
      mainWindow.webContents.send('update-status', data);
    }
  };

  // Run real update
  try {
    const extendedSettings = { ...settings, mcVersion: pack.mcVersion, loader: pack.loader, extraMods: pack.extraMods };
    await checkAndInstallUpdate(packKey, pack.configUrl, instanceDir, sendProgress, extendedSettings);
    return { success: true };
  } catch (err) {
    sendProgress({ status: 'error', message: err.message });
    return { success: false, error: err.message };
  }
});

// Start Launch IPC
ipcMain.handle('start-launch', async (event, packKey, overrideNickname) => {
  const settings = fs.existsSync(settingsPath) ? JSON.parse(fs.readFileSync(settingsPath, 'utf8')) : defaultSettings;
  if (overrideNickname && typeof overrideNickname === 'string' && overrideNickname.trim()) {
    settings.nickname = overrideNickname.trim();
  }
  const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
  const pack = modpacks[packKey];

  if (!pack) throw new Error('Unknown modpack');

  const sendProgress = (data) => {
    if (mainWindow) {
      mainWindow.webContents.send('launch-status', data);
      if (data.status === 'diagnostic_warning') {
        mainWindow.webContents.send('game-diagnostic-warning', data);
      }
    }

    // Discord RPC Update
    if (data.status === 'game_started') {
      setDiscordActivity({
        details: `Playing: ${pack.name}`,
        state: `Nickname: ${settings.nickname}`
      });
    } else if (data.status === 'game_exited' || data.status === 'game_crashed' || data.status === 'error') {
      setDiscordActivity({
        details: 'In Menu',
        state: 'Choosing modpack'
      });
    }

    if (consoleWindow && !consoleWindow.isDestroyed()) {
      if (data.status === 'game_running' || data.status === 'error') {
        let level = 'info';
        if (data.status === 'error') {
          level = 'error';
        } else if (typeof data.message === 'string') {
          const lower = data.message.toLowerCase();
          if (lower.includes('/error]') || lower.includes(' exception') || lower.includes('error:')) {
            level = 'error';
          } else if (lower.includes('/warn]') || lower.includes(' warning:')) {
            level = 'warn';
          }
        }

        consoleWindow.webContents.send('console-log', {
          message: data.message,
          level: level
        });
      }
    }
  };

  // Run real launch
  try {
    const localVersionFile = path.join(instanceDir, 'local_version.json');
    if (!fs.existsSync(localVersionFile)) {
      throw new Error('Modpack must be installed before launching.');
    }
    const localConfig = JSON.parse(fs.readFileSync(localVersionFile, 'utf8'));

    // Pre-flight check: verify mods directory and managed files before launching
    const integrity = checkModpackIntegrity(instanceDir);
    if (!integrity.intact && integrity.reason !== 'not_installed') {
      console.warn(`[Pre-Flight Guard] Detected missing mods for ${packKey} (${integrity.details || integrity.reason}). Restoring before launch...`);
      sendProgress({
        status: 'checking',
        message: 'Missing mod files detected! Restoring modpack before launch...'
      });

      const extendedSettings = { ...settings, mcVersion: pack.mcVersion, loader: pack.loader, extraMods: pack.extraMods };
      await checkAndInstallUpdate(packKey, pack.configUrl, instanceDir, sendProgress, extendedSettings);
      console.log(`[Pre-Flight Guard] Modpack files restored successfully for ${packKey}`);
    }

    await launchMinecraft(
      instanceDir,
      settings.nickname,
      settings.ramGb,
      settings.javaPath,
      settings.jvmArgs,
      localConfig.minecraft,
      localConfig.loader,
      sendProgress,
      packKey,
      settings.forceDiscreteGpu !== false
    );
    return { success: true };
  } catch (err) {
    if (err.javaError) {
      sendProgress({ status: 'java-error', requiredVersion: err.requiredVersion, message: err.message });
      return { success: false, javaError: true, requiredVersion: err.requiredVersion, error: err.message };
    }
    sendProgress({ status: 'error', message: err.message });
    return { success: false, error: err.message };
  }
});

// Check Installed Mods IPC
ipcMain.handle('check-installed-mods', async (event, packKey) => {
  if (!Object.hasOwn(modpacks, packKey)) throw new Error('Unknown modpack');
  try {
    const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
    return getPackBuiltinModsInfo(instanceDir);
  } catch (e) {
    return { hasIris: false, hasOculus: false, hasBuiltinShaders: false, totalModsCount: 0 };
  }
});

// Repair Profile IPC
ipcMain.handle('repair-profile', async (event, packKey) => {
  const instanceDir = path.join(userDataPath, 'game_data', 'instances', packKey);
  const pack = modpacks[packKey];
  if (!pack) throw new Error('Unknown modpack');

  const sendProgress = (data) => {
    if (mainWindow) {
      mainWindow.webContents.send('update-status', data);
    }
    if (consoleWindow && !consoleWindow.isDestroyed() && data.message) {
      consoleWindow.webContents.send('console-log', {
        message: `[Repair] ${data.message}`,
        level: data.status === 'error' ? 'error' : 'info'
      });
    }
  };

  try {
    await repairProfile(instanceDir, packKey, sendProgress, {
      mcVersion: pack.mcVersion,
      loader: pack.loader,
      configUrl: pack.configUrl
    });
    return { success: true };
  } catch (err) {
    sendProgress({ status: 'error', message: err.message });
    return { success: false, error: err.message };
  }
});

// Install Java IPC
ipcMain.handle('install-java', async (event, requiredVersion) => {
  const https = require('https');

  const javaDir = path.join(userDataPath, 'game_data', 'java', `jre-${requiredVersion}`);
  if (fs.existsSync(javaDir)) {
    fs.rmSync(javaDir, { recursive: true, force: true });
  }
  fs.mkdirSync(javaDir, { recursive: true });

  const isWin = process.platform === 'win32';
  const osName = isWin ? 'windows' : (process.platform === 'darwin' ? 'mac' : 'linux');
  const archName = process.arch === 'arm64' ? 'aarch64' : 'x64';
  const ext = isWin ? 'zip' : 'tar.gz';
  const archivePath = path.join(userDataPath, 'game_data', 'java', `jre-${requiredVersion}.${ext}`);
  const apiUrl = `https://api.adoptium.net/v3/binary/latest/${requiredVersion}/ga/${osName}/${archName}/jre/hotspot/normal/eclipse?project=jdk`;

  // Download with redirect support
  function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
      https.get(url, { headers: { 'User-Agent': 'smilk-launcher' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          downloadFile(res.headers.location, dest).then(resolve).catch(reject);
        } else if (res.statusCode === 200) {
          const file = fs.createWriteStream(dest);
          res.pipe(file);
          file.on('finish', () => { file.close(); resolve(); });
          file.on('error', reject);
        } else {
          reject(new Error(`Failed to download: Status Code ${res.statusCode}`));
        }
      }).on('error', reject);
    });
  }

  await downloadFile(apiUrl, archivePath);

  // Extract
  if (isWin) {
    const AdmZip = require('adm-zip');
    const zip = new AdmZip(archivePath);
    zip.extractAllTo(javaDir, true);
  } else {
    const { execSync } = require('child_process');
    try {
      execSync(`tar -xzf "${archivePath}" -C "${javaDir}"`);
    } catch (err) {
      throw new Error(`Failed to extract Java archive on Linux: ${err.message}`);
    }
  }
  try {
    fs.unlinkSync(archivePath);
  } catch (e) {}

  // Find java executable
  function findJava(dir) {
    if (!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir);
    for (const f of files) {
      const fullPath = path.join(dir, f);
      if (fs.statSync(fullPath).isDirectory()) {
        const found = findJava(fullPath);
        if (found) return found;
      } else {
        if (isWin) {
          if (f.toLowerCase() === 'javaw.exe' || f.toLowerCase() === 'java.exe') {
            return fullPath;
          }
        } else {
          if (f === 'java' && path.basename(dir) === 'bin') {
            try { fs.chmodSync(fullPath, 0o755); } catch (e) {}
            return fullPath;
          }
        }
      }
    }
    return null;
  }
  const newJavaPath = findJava(javaDir);

  if (!newJavaPath) {
    throw new Error("Downloaded Java but couldn't find java executable inside!");
  }

  // Update Settings
  const currentSettings = fs.existsSync(settingsPath) ? JSON.parse(fs.readFileSync(settingsPath, 'utf8')) : defaultSettings;
  currentSettings.javaPath = newJavaPath;
  fs.writeFileSync(settingsPath, JSON.stringify(currentSettings, null, 2), 'utf8');

  return { success: true, javaPath: newJavaPath };
});


// Window Control IPCs

ipcMain.on('window-restore', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

ipcMain.on('launcher-hide', () => {
  if (mainWindow) mainWindow.hide();
});

ipcMain.on('launcher-show', () => {
  if (mainWindow) mainWindow.show();
});

// Upload Log IPC
ipcMain.handle('upload-log', async (event, instanceDir) => {
  const logFile = path.join(instanceDir, 'logs', 'latest.log');
  if (!fs.existsSync(logFile)) {
    throw new Error('Log file not found');
  }

  const logContent = fs.readFileSync(logFile, 'utf8');
  const postData = new URLSearchParams({
    'content': logContent
  }).toString();

  const options = {
    hostname: 'api.mclo.gs',
    port: 443,
    path: '/1/log',
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(postData)
    }
  };

  return new Promise((resolve, reject) => {
    const req = require('https').request(options, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          if (json.success) {
            resolve({ success: true, url: json.url });
          } else {
            reject(new Error('Failed to upload log: ' + (json.error || 'Unknown error')));
          }
        } catch (e) {
          reject(new Error('Invalid response from mclo.gs'));
        }
      });
    });

    req.on('error', (e) => {
      reject(new Error(`Network error: ${e.message}`));
    });

    req.write(postData);
    req.end();
  });
});
