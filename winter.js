// Winter decorations share the main animation clock. The original pack art stays underneath.
const winterDecor = (() => {
  const { block, glow, present, drawSleigh } = santaArt;
  const garland = document.getElementById('winter-lights');
  const tree = document.getElementById('winter-tree');
  const bell = document.getElementById('santa-bell');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#ff6271', '#ffdb76', '#64ecbc', '#ffd379', '#8ddcff'];
  let active = false, snowfall = false, garlandWidth = 0, lastFrame = -Infinity;
  let flyby = null, sound, lights, fir;
  function randomSequence(seed) {
    return () => (seed = seed * 16807 % 2147483647) / 2147483647;
  }

  function layer(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  }

  function star(g, x, y, radius, color) {
    g.fillStyle = color;
    g.beginPath();
    for (let j = 0; j < 10; j++) {
      const angle = j * Math.PI / 5 - Math.PI / 2;
      const r = j % 2 ? radius * .48 : radius;
      g.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    }
    g.closePath();
    g.fill();
  }

  // Snow-tipped fir boughs drape between hooks, with a second wire of pendant bulbs.
  function buildGarland(width) {
    const g = layer(width, 100);
    const rng = randomSequence(57);
    const spans = Math.max(3, Math.round(width / 280));
    const curve = x => Math.abs(Math.sin(x / width * spans * Math.PI));
    const bulbs = [];
    const wire = (offset, depth, color, size) => {
      g.beginPath();
      for (let x = 0; x <= width; x++) g.lineTo(x, offset + depth * curve(x));
      g.strokeStyle = color;
      g.lineWidth = size;
      g.stroke();
    };
    wire(3, 16, '#062124', 15);
    wire(18, 21, '#02151f', 3);
    wire(17, 21, '#63836c', 1);
    for (let i = 0; i < 3; i++) {
      for (let x = -10; x < width + 10; x += 2) {
        const y = 3 + 16 * curve(x) + (rng() - .5) * 10;
        const dx = (Math.cos(x * spans * Math.PI * 2 / width) > 0 ? 1 : -1) * (6 + rng() * 14);
        const dy = (rng() - .47) * 25;
        const palette = [['#021f20','#072726'], ['#07513f','#0b4537'], ['#137052','#229471','#427f60']];
        g.strokeStyle = palette[i][Math.floor(rng() * palette[i].length)];
        g.lineWidth = 3.5 - i;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + dx, y + dy);
        g.moveTo(x + dx * .5, y + dy * .5);
        g.lineTo(x + dx, y + dy + 4);
        g.stroke();
        if (i === 2 && rng() < .28) block(g, '#baded7c2', x, y - 6, 3 + rng() * 6, 2);
      }
    }
    for (let i = 0; i <= spans; i++) {
      const hook = Math.round(width * i / spans);
      for (let b = 0; b < 3; b++) {
        const x = hook + b * 5 - 4, y = b === 1 ? 11 : 7;
        block(g, '#8f0f2c', x - 3, y - 3, 7, 7);
        block(g, '#f24350', x - 3, y - 3, 6, 5);
        block(g, '#ffb18c', x - 2, y - 2, 2, 2);
      }
      if (i === 0 || i === spans) continue;
      const drop = i % 2 ? 53 : 41;
      block(g, '#ecbc6b', hook, 15, 1, drop - 14);
      glow(g, hook, drop, 19, '#ffb443');
      star(g, hook, drop, 11, '#ffe08d');
      star(g, hook, drop, 6, '#fff5d5');
    }
    const count = spans * 8;
    for (let i = 0; i < count; i++) {
      const x = Math.round((i + .5) * width / count);
      const y = Math.round(17 + 21 * curve(x));
      const color = colors[i % colors.length];
      block(g, '#09191e', x - 3, y - 1, 6, 8);
      block(g, '#907440', x - 2, y + 4, 4, 2);
      block(g, color, x - 3, y + 6, 6, 10);
      block(g, color, x - 4, y + 8, 8, 6);
      block(g, '#fff3cd', x - 2, y + 7, 2, 4);
      bulbs.push([x, y + 10, color, rng() * 6]);
    }
    // Hanging glass ornaments on the outer side of the scene.
    for (const [dx, length, color] of [[74, 48, '#d52e46'], [34, 30, '#e19c38']]) {
      const x = width - dx, y = 12 + length;
      block(g, '#feeaa2', x, 5, 1, length);
      block(g, '#d5974a', x - 3, y - 2, 6, 5);
      block(g, '#552439', x - 6, y + 2, 13, 16);
      block(g, color, x - 6, y + 2, 12, 15);
      block(g, color, x - 8, y + 5, 16, 9);
      for (let j = -6; j < 7; j += 2) block(g, '#ffe3ae', x + j, y + 8 + (j % 4 ? 1 : -1), 2, 2);
      block(g, '#fff9d7', x - 4, y + 4, 3, 2);
    }
    return { g, bulbs };
  }

  function buildTree() {
    const g = layer(108, 109);
    const bulbs = [];
    const rng = randomSequence(94);
    const cx = 60;
    // Snowdrift and an evergreen with overlapping step-shaped tiers.
    for (let x = 0; x < 108; x++) {
      const depth = Math.sin(x / 108 * Math.PI) * (8 + 2 * Math.sin(x * .18));
      block(g, '#abc9dc', x, 106 - depth, 1, depth + 3);
      block(g, '#f0fbff', x, 105 - depth, 1, depth + 1);
    }
    block(g, '#542f2b', 55, 83, 10, 17);
    block(g, '#94603b', 56, 88, 3, 12);
    for (let i = 4; i >= 0; i--) {
      const top = 14 + i * 13;
      const radius = 11 + i * 6;
      const h = 22 + i * 2;
      for (let x = -radius; x <= radius; x++) {
        const t = Math.abs(x) / radius;
        const y = Math.floor((top + t * (h - 5)) / 2) * 2;
        const bottom = top + h - Math.round(t * 3) + Math.floor(Math.sin(x * .67) * 2);
        block(g, '#042d30', cx + x, y, 1, bottom - y + 2);
        block(g, x < 0 ? '#12705a' : '#095344', cx + x, y, 1, bottom - y - 1);
        if (rng() < .5) block(g, '#58b28565', cx + x, y + 2, 1, 4);
        block(g, '#7fbbc1', cx + x, y, 1, 3 + rng() * 2);
        block(g, '#e1f5f0', cx + x, y, 1, 1 + rng() * 2);
      }
    }
    for (let i = 0; i < 5; i++) {
      const r = 7 + 5.7 * i;
      const y = 25 + i * 14;
      const swag = x => Math.round(y + 4 * Math.cos(x / r * 2.4) + (i % 2 ? -1 : 1) * x * .08);
      for (let x = -r; x < r; x++) block(g, '#dba555', cx + x, swag(x), 1, 1);
      for (let x = -r + 2; x < r; x += 6) {
        const pick = colors[Math.floor(rng() * colors.length)];
        bulbs.push([Math.round(cx + x), swag(x), pick, rng() * 6]);
      }
      for (let x = -r + 4; x < r; x += 12) {
        const bx = cx + x, by = swag(x) + 5;
        block(g, '#703b3f', bx - 1, by - 1, 4, 5);
        block(g, rng() < .67 ? '#fb4250' : '#ffc651', bx - 2, by, 5, 3);
        block(g, '#fff1b4', bx - 1, by, 1, 1);
      }
    }
    glow(g, cx, 11, 12, '#ffba37');
    star(g, cx, 11, 9, '#ffbd39');
    star(g, cx, 10, 7, '#fff1a5');
    block(g, '#fffbe4', cx - 1, 9, 3, 3);
    // Snowman with a scarf, twig arms and a top hat.
    const snowball = (x, y, r) => {
      for (let j = -r; j <= r; j++) {
        const dx = Math.round(Math.sqrt(r * r - j * j));
        block(g, '#a8cce1', x - dx, y + j, dx * 2 + 1, 1);
        if (j < r - 1) block(g, '#effaff', x - dx, y + j, Math.max(1, dx * 2 - 2), 1);
      }
    };
    for (let i = 0; i < 9; i++) {
      block(g, '#8a593e', 13 - i, 91 - i, 2, 3);
      block(g, '#8a593e', 28 + i, 91 - i, 2, 3);
    }
    snowball(20, 94, 10);
    snowball(20, 80, 8);
    block(g, '#102034', 11, 72, 18, 3);
    block(g, '#16273b', 14, 65, 12, 7);
    block(g, '#f2364a', 14, 70, 12, 2);
    for (const x of [15,21]) block(g, '#13263b', x, 78, 2, 2);
    block(g, '#ff8629', 12, 81, 7, 2);
    block(g, '#d4203f', 12, 85, 16, 3);
    block(g, '#ef344f', 24, 87, 4, 8);
    block(g, '#ffbe5e', 24, 92, 4, 1);
    for (const y of [90,95]) block(g, '#244154', 18, y, 2, 2);
    present(g, 34, 91, 15, 11, '#f64351', '#ffd16e');
    present(g, 47, 96, 11, 9, '#ebaf4e', '#fff2b8');
    present(g, 70, 87, 14, 14, '#5273da', '#dbebff');
    present(g, 83, 93, 17, 11, '#ec294b', '#ffcf52');
    present(g, 62, 96, 11, 8, '#1caa8d', '#ffd199');
    return { g, bulbs };
  }

  function village() {
    const canvas = document.getElementById('winter-village');
    const g = canvas.getContext('2d');
    const rng = randomSequence(192);
    for (let i = 0; i < 42; i++) block(g, '#daf9ff8c', rng() * 264, rng() * 61, 2, 2);
    for (let x = 0; x < 264; x += 2) {
      const ground = 55 + Math.round(7 * Math.sin(x / 33));
      block(g, '#77aeb62b', x, ground, 2, 84 - ground);
    }
    const pine = (x, h, shade) => {
      for (let y = 0; y < h; y += 3) {
        const r = 1 + Math.floor(y * .29) - (y % 15 === 0 ? 3 : 0);
        if (r < 0) continue;
        block(g, shade, x - r, 78 - h + y, r * 2, 4);
        block(g, '#b6daddac', x - r, 78 - h + y, 3, 2);
        if (y % 15 === 6) block(g, '#b6daddac', x - r, 78 - h + y, r * 2, 2);
      }
    };
    for (let x = 2; x < 275; x += 13) pine(x, Math.round(18 + rng() * 37), '#246065');
    function cottage(x, y) {
      block(g, '#966655', x + 9, y - 9, 6, 16);
      block(g, '#e1f8ff', x + 7, y - 10, 10, 3);
      block(g, '#dce9f873', x + 11, y - 16, 5, 3);
      block(g, '#dce9f854', x + 15, y - 22, 7, 4);
      block(g, '#76404a', x - 18, y, 36, 25);
      for (let j = 0; j < 21; j += 2) {
        const dy = y - 14 + Math.round(j * .84);
        for (const side of [-1, 1]) {
          block(g, '#a7373c', x + j * side, dy, 3, 6);
          block(g, '#f0faff', x + j * side, dy - 3, 3, 5);
        }
      }
      for (const dx of [-12, 5]) {
        glow(g, x + dx + 4, y + 13, 13, '#ffa642');
        block(g, '#ffdd83', x + dx, y + 8, 8, 10);
        block(g, '#aa5740', x + dx + 3, y + 8, 2, 10);
        block(g, '#aa5740', x + dx, y + 12, 8, 2);
      }
    }
    cottage(72, 50);
    cottage(169, 55);
    for (const x of [9,30,104,131,199,228,255]) pine(x, Math.floor(32 + rng() * 41), '#103c42');
    for (let x = 0; x < 264; x += 3) {
      const y = 72 + Math.round(4 * Math.sin(x / 17) + 2 * Math.sin(x / 43));
      block(g, '#96bccc', x, y, 3, 85 - y);
      block(g, '#e2f5f8', x, y, 3, 5);
    }
  }

  // Draw at the decoration's own resolution. The needles and gifts are cached.
  function twinkle(canvas, art, t, size) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.imageSmoothingEnabled = false;
    g.scale(canvas.width / art.g.canvas.width, canvas.height / art.g.canvas.height);
    g.drawImage(art.g.canvas, 0, 0);
    for (const [x, y, color, phase] of art.bulbs) {
      g.globalAlpha = .74 + .25 * Math.sin(t * 2 + phase);
      glow(g, x, y, size, color);
      block(g, '#fffbe2', x - 1, y - 1, 2, 2);
    }
    g.restore();
  }

  const rng = randomSequence(2027);
  const flakes = Array.from({ length: 380 }, (_, i) => {
    const depth = .28 + rng() * .72;
    return { x: rng(), y: rng(), depth, phase: rng() * 6, crystal: i % 15 === 0 };
  });

  function drawSnow(g, width, height, time) {
    const count = Math.min(flakes.length, Math.ceil(width * height / 2950));
    g.fillStyle = '#effcff';
    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      const t = time * f.depth;
      const x = Math.floor((f.x * width + t * 11 + 24 * Math.sin(t * 1.2 + f.phase) + 40) % (width + 36)) - 18;
      const y = Math.floor((f.y * height + t * 54) % (height + 16)) - 8;
      const s = Math.round(3.5 * f.depth);
      g.globalAlpha = f.depth * (x < width * .64 ? .52 : .93);
      if (f.crystal) {
        g.fillRect(x - s, y, s * 2 + 1, 1);
        g.fillRect(x, y - s, 1, s * 2 + 1);
        g.fillRect(x - 1, y - 1, 3, 3);
      } else {
        g.fillRect(x, y, s, s);
      }
    }
  }

  // An optional sound and sleigh ride, only triggered by the bell.
  function stopFlyby() {
    if (!flyby) return;
    flyby = null;
    sound?.pause();
    bell.classList.remove('ringing');
  }
  bell.addEventListener('click', () => {
    if (!active) return;
    if (flyby) return stopFlyby();
    sound ??= new Audio('santa-clauss-passing-sound-fx.mp3');
    sound.volume = .3;
    sound.currentTime = 0;
    sound.play().catch(() => {}); // The silent animation also works without an audio device.
    flyby = { start: performance.now() };
    bell.classList.add('ringing');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopFlyby();
  });

  function sleigh(g, w, h, now) {
    const p = (now - flyby.start) / 9636;
    if (p >= 1) return stopFlyby();
    const scale = Math.min(3, Math.max(2, Math.round(w / 570)));
    const x = reduced.matches ? w * .73 : w + 15 - p * (w + 106 * scale);
    const y = reduced.matches ? 93 : .21 * h + 34 * Math.sin(p * 2 * Math.PI) - 10 * Math.sin(p * 4 * Math.PI);
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(scale, scale);
    drawSleigh(g, p, reduced.matches);
    g.restore();
  }

  return {
    configure(enabled, snow, showDecorations = true) {
      active = enabled;
      snowfall = snow;
      document.body.classList.toggle('winter', enabled && showDecorations);
      if (!enabled) return stopFlyby();
      if (!showDecorations) return;
      if (!fir) {
        fir = buildTree();
        village();
      }
      lastFrame = -Infinity;
    },
    stopFlyby,
    draw(g, w, h) {
      if (!active || !w || !h) return;
      const now = performance.now();
      const t = reduced.matches ? 0 : now / 1000;
      const width = garland.clientWidth;
      if (width && width !== garlandWidth) {
        garland.width = garlandWidth = width;
        garland.height = 100;
        lights = buildGarland(width);
        lastFrame = -Infinity;
      }
      if (width && lights && (lastFrame === -Infinity || (!reduced.matches && now - lastFrame >= 80))) {
        twinkle(garland, lights, t, 17);
        twinkle(tree, fir, t, 4);
        lastFrame = now;
      }
      g.save();
      if (snowfall) drawSnow(g, w, h, t);
      g.globalAlpha = 1;
      if (flyby) sleigh(g, w, h, now);
      g.restore();
    }
  };
})();
