const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { shouldPlayIntro, readLastShown, markShown, startIntro } = require('../santa-intro');

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'santa-intro-'));
test.after(() => fs.rmSync(folder, { recursive: true, force: true }));

const evening = new Date(2026, 11, 31, 23, 59);
const base = { season: 'new-year', platform: 'win32', reducedMotion: false, now: evening };

test('the intro plays once per local day', () => {
  const file = path.join(folder, 'intro.json');
  assert.equal(shouldPlayIntro({ ...base, lastShown: readLastShown(file) }), true);
  markShown(file, evening);
  assert.equal(readLastShown(file), '2026-12-31');
  assert.equal(shouldPlayIntro({ ...base, lastShown: readLastShown(file) }), false);
  const afterMidnight = new Date(2027, 0, 1, 0, 1);
  assert.equal(shouldPlayIntro({ ...base, now: afterMidnight, lastShown: readLastShown(file) }), true);
});

test('other themes, reduced motion and Linux never play it', () => {
  for (const change of [{ season: 'classic' }, { season: 'halloween' }, { reducedMotion: true }, { platform: 'linux' }]) {
    assert.equal(shouldPlayIntro({ ...base, ...change }), false);
    assert.equal(shouldPlayIntro({ ...base, ...change, force: true }), false);
  }
});

test('--santa skips only the daily limit', () => {
  assert.equal(shouldPlayIntro({ ...base, lastShown: '2026-12-31', force: true }), true);
});

test('a damaged or unwritable date file is harmless', () => {
  const file = path.join(folder, 'broken.json');
  for (const content of ['{oops', 'null', '']) {
    fs.writeFileSync(file, content);
    assert.equal(readLastShown(file), undefined);
  }
  assert.doesNotThrow(() => markShown(path.join(folder, 'missing', 'intro.json'), evening));
});

function setup({ emptyShot = false, limits } = {}) {
  const events = [];
  class FakeWindow extends EventEmitter {
    constructor(options) {
      super();
      this.options = options;
      this.destroyed = false;
      this.webContents = new EventEmitter();
      this.webContents.ipc = new EventEmitter();
      this.webContents.send = (channel, data) => events.push([channel, data]);
      FakeWindow.last = this;
    }
    loadFile() { return Promise.resolve(); }
    setIgnoreMouseEvents(value) { this.ignoresMouse = value; }
    setAlwaysOnTop() {}
    showInactive() { events.push(['overlay-shown']); }
    getBounds() { return { x: 100, y: 0, width: 1920, height: 1080 }; }
    isDestroyed() { return this.destroyed; }
    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      this.emit('closed');
    }
  }
  let captures = 0;
  const launcher = {
    isDestroyed: () => false,
    getContentBounds: () => ({ x: 535, y: 190, width: 1050, height: 700 }),
    show: () => events.push(['launcher-shown']),
    webContents: {
      // A hidden window answers the first request with an old frame.
      capturePage: async () => {
        const frame = captures++ ? 'current' : 'stale';
        return { isEmpty: () => emptyShot, toPNG: () => Buffer.from(frame) };
      }
    }
  };
  let opened = 0;
  const intro = startIntro({
    BrowserWindow: FakeWindow,
    screen: { getPrimaryDisplay: () => ({ workArea: { x: 100, y: 0, width: 1920, height: 1032 } }) },
    launcher,
    onOpen: () => opened++,
    log: () => {},
    limits: { refresh: 0, ...limits }
  });
  const overlay = FakeWindow.last;
  return {
    intro, overlay, events,
    say: channel => overlay.webContents.ipc.emit(channel, {}),
    names: () => events.map(([name]) => name),
    opened: () => opened
  };
}
const settle = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));

test('the launcher appears only once its snapshot has grown out of the gift', async () => {
  const s = setup();
  assert.equal(s.overlay.ignoresMouse, true);
  assert.equal(s.overlay.options.focusable, false);
  s.say('intro-ready');
  const result = s.intro.deliver();
  await settle();
  assert.deepEqual(s.names(), ['overlay-shown', 'intro-start']);
  assert.equal(s.opened(), 0);
  s.say('intro-landed');
  await settle();
  const open = s.events.find(([name]) => name === 'intro-open')[1];
  assert.equal(open.image.toString(), 'current');
  assert.deepEqual(open.rect, { x: 435, y: 190, width: 1050, height: 700 });
  assert.equal(s.opened(), 1);
  assert.ok(!s.names().includes('launcher-shown'));
  s.say('intro-grown');
  assert.equal(await result, true);
  assert.ok(s.names().includes('launcher-shown'));
  await settle(200);
  assert.equal(s.names().at(-1), 'intro-swap');
  s.say('intro-done');
  assert.equal(s.overlay.destroyed, true);
});

test('Santa waits for the launcher to finish painting, but not for long', async () => {
  const quick = setup({ limits: { headStart: 40 } });
  quick.say('intro-ready');
  await settle();
  assert.deepEqual(quick.names(), []);
  await settle(60);
  assert.deepEqual(quick.names(), ['overlay-shown', 'intro-start']);
  quick.intro.close();
});

test('an empty snapshot leaves the reveal to the usual fade', async () => {
  const s = setup({ emptyShot: true });
  s.say('intro-landed');
  const result = s.intro.deliver();
  await settle();
  assert.deepEqual(s.events.at(-1), ['intro-open', null]);
  s.say('intro-grown');
  assert.equal(await result, false);
  assert.ok(!s.names().includes('launcher-shown'));
  assert.equal(s.overlay.destroyed, false); // Santa still finishes the flight.
  s.intro.close();
});

test('a crashed overlay does not hold the launcher back', async () => {
  const s = setup();
  s.overlay.webContents.emit('render-process-gone', {}, { reason: 'crashed' });
  assert.equal(await s.intro.deliver(), false);
  assert.equal(s.overlay.destroyed, true);
  assert.equal(s.opened(), 0);
});

test('a gift that never lands gives up', async () => {
  const s = setup({ limits: { landing: 20 } });
  assert.equal(await s.intro.deliver(), false);
  assert.equal(s.overlay.destroyed, true);
});

test('a gift does not wait forever for a slow launcher', async () => {
  const s = setup({ limits: { patience: 20 } });
  s.say('intro-landed');
  await settle(50);
  assert.equal(s.overlay.destroyed, true);
  assert.equal(await s.intro.deliver(), false);
});

test('closing the launcher mid-flight ends the intro', async () => {
  const s = setup();
  const result = s.intro.deliver();
  s.intro.close();
  assert.equal(await result, false);
  assert.equal(s.overlay.destroyed, true);
});
