// New Year intro, main process side. Santa crosses the monitor in a transparent
// overlay and drops the gift that the launcher window opens from.
// Nothing here may keep the launcher from opening: every wait is limited.
const fs = require('fs');
const os = require('os');
const path = require('path');

function dayKey(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function shouldPlayIntro({ season, lastShown, now = new Date(), platform, reducedMotion, force = false }) {
  if (platform !== 'win32' || season !== 'new-year' || reducedMotion) return false;
  return force || lastShown !== dayKey(now);
}

// Kept apart from settings.json, which the renderer rewrites with the fields it knows.
function readLastShown(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')).lastShown;
  } catch {
    return undefined;
  }
}

function markShown(file, now = new Date()) {
  try {
    fs.writeFileSync(file, JSON.stringify({ lastShown: dayKey(now) }), 'utf8');
  } catch { /* The intro simply plays again next time. */ }
}

// Windows 11 rounds window corners, so the snapshot has to match them.
function cornerRadius() {
  return process.platform === 'win32' && Number(os.release().split('.')[2]) >= 22000 ? 8 : 0;
}

const DEFAULT_LIMITS = {
  headStart: 1500, // how long Santa waits for the launcher's first paint
  landing: 12000,  // overlay start until the gift is down
  patience: 15000, // gift down until the launcher is ready
  refresh: 60,     // between the two snapshot requests
  snapshot: 1500,
  growth: 4000,
  total: 60000
};

function startIntro({ BrowserWindow, screen, launcher, onOpen, log, limits: custom }) {
  const limits = { ...DEFAULT_LIMITS, ...custom };
  const overlay = new BrowserWindow({
    // The launcher opens in the middle of the work area, and so does the gift.
    ...screen.getPrimaryDisplay().workArea,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    title: 'smilk',
    webPreferences: {
      preload: path.join(__dirname, 'preload-intro.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  });
  overlay.setIgnoreMouseEvents(true);
  overlay.setAlwaysOnTop(true, 'screen-saver');

  const contents = overlay.webContents;
  const timers = new Set();
  const after = (ms, action) => {
    const timer = setTimeout(action, ms);
    timers.add(timer);
    return timer;
  };
  const send = (channel, data) => {
    if (!overlay.isDestroyed()) contents.send(channel, data);
  };

  let breakIntro;
  const broken = new Promise((_, reject) => { breakIntro = reject; });
  broken.catch(() => {}); // It may break before anybody is waiting.

  const close = () => {
    if (!overlay.isDestroyed()) overlay.destroy();
  };
  const abort = reason => {
    breakIntro(new Error(reason));
    close();
  };
  overlay.on('closed', () => {
    timers.forEach(clearTimeout);
    breakIntro(new Error('the overlay was closed'));
  });
  contents.on('render-process-gone', (_event, details) => abort('the overlay stopped: ' + details.reason));

  const landingTimer = after(limits.landing, () => abort('the gift did not land in time'));
  let patienceTimer, delivering = false;
  const landed = new Promise(resolve => contents.ipc.once('intro-landed', () => {
    clearTimeout(landingTimer);
    if (!delivering) patienceTimer = after(limits.patience, () => abort('the launcher took too long'));
    resolve();
  }));
  const grown = new Promise(resolve => contents.ipc.once('intro-grown', resolve));
  // Painting the launcher's first scene stalls the GPU for a moment. Take off after it.
  let takeOff;
  const cleared = new Promise(resolve => { takeOff = resolve; });
  after(limits.headStart, takeOff);
  contents.ipc.once('intro-ready', async () => {
    await cleared;
    if (overlay.isDestroyed()) return;
    overlay.showInactive();
    send('intro-start');
  });
  contents.ipc.once('intro-done', close);
  after(limits.total, close);
  overlay.loadFile(path.join(__dirname, 'intro.html')).catch(error => abort(error.message));

  // The launcher keeps running while hidden, so this is its current frame.
  async function snapshot() {
    const bounds = launcher.getContentBounds();
    try {
      const capture = () => launcher.webContents.capturePage(
        { x: 0, y: 0, width: bounds.width, height: bounds.height }, { stayHidden: true });
      // A hidden window answers the first request with an old frame, so ask twice.
      const shot = await Promise.race([
        capture().then(() => new Promise(resolve => after(limits.refresh, resolve))).then(capture),
        new Promise(resolve => after(limits.snapshot, resolve))
      ]);
      if (!shot || shot.isEmpty()) return null;
      const origin = overlay.getBounds();
      return {
        image: shot.toPNG(),
        rect: { x: bounds.x - origin.x, y: bounds.y - origin.y, width: bounds.width, height: bounds.height },
        radius: cornerRadius()
      };
    } catch (error) {
      log('Intro snapshot failed: ' + error.message);
      return null;
    }
  }

  // Call once the launcher is painted. True means its window is already on screen,
  // false means the caller still has to reveal it.
  async function deliver() {
    delivering = true;
    takeOff();
    clearTimeout(patienceTimer);
    try {
      await Promise.race([broken, landed]);
      const picture = await Promise.race([broken, snapshot()]);
      send('intro-open', picture);
      onOpen();
      await Promise.race([
        broken,
        grown,
        new Promise((_, reject) => after(limits.growth, () => reject(new Error('the gift did not open'))))
      ]);
      if (!picture) return false;
      launcher.show();
      // Give the real window a few frames underneath before its picture fades.
      after(120, () => send('intro-swap'));
      return true;
    } catch (error) {
      log('Intro skipped: ' + error.message);
      close();
      return false;
    }
  }

  return { deliver, close };
}

module.exports = { shouldPlayIntro, readLastShown, markShown, startIntro };
