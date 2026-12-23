// New Year intro. Santa flies right to left over the desktop and throws a gift that
// grows into the launcher. santa-intro.js decides when it may open. Times in seconds.
(() => {
  const { block, glow, drawSleigh } = santaArt;
  const SOUND_LENGTH = 9.636;
  const OVER_CENTER = 3.7;  // The jingle peaks here.
  const RELEASE = 3.5;
  const LANDING = 4.45;
  const SETTLED = 4.85;
  const BURST = .16;        // Light first, then the interface.
  const GROWTH = .75;
  const SWAP_FADE = .18;

  const canvas = document.getElementById('sky');
  const g = canvas.getContext('2d');
  const sound = new Audio('santa-clauss-passing-sound-fx.mp3');
  sound.volume = .3;

  let W, H, unit;
  let start = 0, last = 0;
  let landed = false, grown = false, finished = false;
  let opened = null, picture = null, swapped = null, preparing = null;
  const dust = [], confetti = [];

  const clamp = v => Math.min(1, Math.max(0, v));
  const easeOut = v => 1 - (1 - v) ** 3;
  const mix = (a, b, t) => a + (b - a) * t;
  const between = (a, b) => a + Math.random() * (b - a);

  function resize() {
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * devicePixelRatio);
    canvas.height = Math.round(H * devicePixelRatio);
    unit = Math.max(3, Math.round(W / 400));
  }

  // The gift is drawn once at one pixel per unit, then enlarged with hard edges.
  function sprite(width, height, paint) {
    const art = document.createElement('canvas');
    art.width = width;
    art.height = height;
    paint(art.getContext('2d'));
    return art;
  }
  const box = sprite(26, 17, c => {
    block(c, '#d92a45', 0, 0, 26, 17);
    block(c, '#f24c5b', 0, 0, 5, 17);
    block(c, '#a3183a', 21, 0, 5, 17);
    block(c, '#7d1031', 0, 0, 26, 2);
    block(c, '#a3183a', 0, 16, 26, 1);
    for (const [x, y] of [[3, 5], [8, 10], [3, 13], [17, 5], [22, 9], [18, 13]]) block(c, '#ffd9cf', x, y, 1, 1);
    block(c, '#ffd166', 11, 0, 4, 17);
    block(c, '#fff0b3', 11, 0, 1, 17);
    block(c, '#d9953c', 14, 0, 1, 17);
  });
  const lid = sprite(30, 14, c => {
    block(c, '#ec3a51', 0, 8, 30, 6);
    block(c, '#ff7a7f', 0, 8, 30, 1);
    block(c, '#a3183a', 0, 13, 30, 1);
    block(c, '#ffd166', 13, 8, 4, 6);
    block(c, '#fff0b3', 13, 8, 1, 6);
    // Bow
    for (const side of [0, 1]) {
      const at = (x, w) => side ? 30 - x - w : x;
      block(c, '#ffd166', at(6, 7), 2, 7, 5);
      block(c, '#ffd166', at(7, 5), 1, 5, 7);
      block(c, '#b87324', at(8, 3), 3, 3, 3);
      block(c, '#fff0b3', at(7, 4), 1, 4, 1);
    }
    block(c, '#ffe08d', 13, 3, 4, 5);
    block(c, '#d9953c', 13, 7, 4, 1);
  });

  // Where the loose present sits on the sleigh, in sprite units.
  const HOLD_X = 74.5, HOLD_Y = 12;
  function sleighAt(t) {
    const from = W + 10;
    const speed = (from - (W / 2 - HOLD_X * unit)) / OVER_CENTER;
    return {
      x: from - speed * t,
      y: H * .15 + Math.sin(t * 1.5) * H * .025 - Math.sin(t * 3.1) * H * .008
    };
  }

  // Bottom centre of the box, its size and tilt.
  function giftAt(t) {
    const size = Math.max(4, Math.round(H / 170));
    const floor = H / 2 + box.height * size / 2;
    if (t < LANDING) {
      const p = clamp((t - RELEASE) / (LANDING - RELEASE));
      const from = sleighAt(Math.min(t, RELEASE));
      const small = unit * .4;
      return {
        x: mix(from.x + HOLD_X * unit, W / 2, easeOut(p)),
        y: mix(from.y + HOLD_Y * unit + 9 * small, floor, p * p),
        size: mix(small, size, p),
        tilt: Math.sin(p * Math.PI) * -.35,
        squash: -.08 * p
      };
    }
    const k = t - LANDING;
    const wait = Math.max(0, t - SETTLED);
    // Two quick shakes, a pause, repeat until the launcher is ready.
    const shake = wait % .9 < .5 ? Math.sin(wait * 44) * .07 : 0;
    return {
      x: W / 2,
      y: floor - Math.abs(Math.sin(k * Math.PI / .26)) * Math.exp(-k * 8) * size * 9,
      size,
      tilt: shake,
      squash: Math.exp(-k * 9) * .28 * Math.cos(k * 24)
    };
  }

  function addDust(x, y, dt) {
    if (Math.random() > dt * 70) return;
    dust.push({
      x, y, vx: between(-10, 45), vy: between(12, 55), age: 0, life: between(1, 2.4),
      size: Math.random() < .25 ? 4 : 2, color: Math.random() < .55 ? '#f3fcff' : '#ffe39a'
    });
  }

  function throwConfetti(x, y) {
    const colors = ['#ff6271', '#ffdb76', '#64ecbc', '#8ddcff', '#ffffff', '#f3fcff'];
    for (let i = 0; i < 130; i++) {
      const angle = between(-Math.PI, 0);
      const speed = between(.25, 1) * H * .95;
      confetti.push({
        x, y, vx: Math.cos(angle) * speed * 1.15, vy: Math.sin(angle) * speed, age: 0, life: between(.9, 2),
        size: 3 + Math.floor(Math.random() * 3) * 2, color: colors[i % colors.length]
      });
    }
  }

  function drawParticles(list, dt, gravity, drag) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.age += dt;
      if (p.age >= p.life) {
        list.splice(i, 1);
        continue;
      }
      p.vy += gravity * dt;
      p.vx *= 1 - drag * dt;
      p.vy *= 1 - drag * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.globalAlpha = clamp((p.life - p.age) * 2.5);
      block(g, p.color, p.x, p.y, p.size, p.size);
    }
    g.globalAlpha = 1;
  }

  function drawRays(x, y, t) {
    const strength = clamp(t / .12) * (1 - clamp((t - .35) / .8));
    if (strength <= 0) return;
    const reach = H * mix(.25, .72, easeOut(clamp(t / .6)));
    g.save();
    g.translate(x, y);
    g.rotate(t * .35);
    const paint = g.createRadialGradient(0, 0, 0, 0, 0, reach);
    paint.addColorStop(0, '#fff6d0');
    paint.addColorStop(.35, '#ffd97a99');
    paint.addColorStop(1, '#ffc24a00');
    g.fillStyle = paint;
    g.globalAlpha = strength * .75;
    for (let i = 0; i < 14; i++) {
      const angle = i * Math.PI / 7;
      const spread = i % 2 ? .07 : .13;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(angle - spread) * reach, Math.sin(angle - spread) * reach);
      g.lineTo(Math.cos(angle + spread) * reach, Math.sin(angle + spread) * reach);
      g.fill();
    }
    const core = g.createRadialGradient(0, 0, 0, 0, 0, reach * .75);
    core.addColorStop(0, '#fffbea');
    core.addColorStop(.25, '#ffe9a8d0');
    core.addColorStop(.6, '#ffcf6a50');
    core.addColorStop(1, '#ffc24a00');
    g.globalAlpha = strength;
    block(g, core, -reach, -reach, reach * 2, reach * 2);
    g.restore();
  }

  function drawGift(t, since) {
    const gift = giftAt(opened === null ? t : opened);
    const s = gift.size;
    const mouth = gift.y - box.height * s;
    if (since !== null) drawRays(gift.x, mouth, since);
    // The interface covers the box as it grows. Without a picture the box fades instead.
    const fade = since === null ? 1 : 1 - clamp((since - .3) / .3);
    if (fade <= 0) return;

    g.save();
    g.globalAlpha = fade;
    if (since === null && t > LANDING) {
      const pulse = clamp((t - LANDING) / .4) * (.75 + .25 * Math.sin(t * 9));
      g.save();
      g.globalAlpha = pulse;
      glow(g, gift.x, gift.y - box.height * s / 2, s * 32, '#ffc558');
      g.restore();
    }
    g.imageSmoothingEnabled = false;
    g.translate(gift.x, gift.y);
    g.rotate(gift.tilt);
    g.scale(1 + gift.squash, 1 - gift.squash);
    g.drawImage(box, -box.width * s / 2, -box.height * s, box.width * s, box.height * s);
    if (since === null) {
      g.drawImage(lid, -lid.width * s / 2, -(box.height + lid.height - 3) * s, lid.width * s, lid.height * s);
    } else {
      block(g, '#fff3c4', -box.width * s / 2, -box.height * s, box.width * s, s * 2);
      g.translate(since * s * 55, -box.height * s - since * s * 190 + since * since * s * 260);
      g.rotate(since * 5);
      g.drawImage(lid, -lid.width * s / 2, -(lid.height - 3) * s, lid.width * s, lid.height * s);
    }
    g.restore();
  }

  function drawPicture(since) {
    if (!picture || since < BURST) return;
    const alpha = swapped === null ? 1 : 1 - clamp((performance.now() / 1000 - swapped) / SWAP_FADE);
    if (alpha <= 0) {
      picture.image.close();
      picture = null;
      return;
    }
    const { image, rect, radius } = picture;
    const q = clamp((since - BURST) / GROWTH);
    const e = easeOut(q);
    const scale = mix(.05, 1, e);
    const gift = giftAt(opened);
    const x = mix(gift.x, rect.x + rect.width / 2, e);
    const y = mix(gift.y - box.height * gift.size, rect.y + rect.height / 2, e);
    g.save();
    g.globalAlpha = alpha * clamp(q * 8);
    g.translate(x, y);
    g.scale(scale, scale);
    g.beginPath();
    g.roundRect(-rect.width / 2, -rect.height / 2, rect.width, rect.height, radius);
    g.save();
    g.clip();
    g.imageSmoothingQuality = 'high';
    g.drawImage(image, -rect.width / 2, -rect.height / 2, rect.width, rect.height);
    g.fillStyle = '#fff4cf';
    g.globalAlpha *= (1 - e) * .85;
    g.fillRect(-rect.width / 2, -rect.height / 2, rect.width, rect.height);
    g.restore();
    if (q < 1) {
      g.globalAlpha *= 1 - q;
      g.strokeStyle = '#ffdc7a';
      g.lineWidth = 4 / scale;
      g.stroke();
    }
    g.restore();
  }

  function frame() {
    const now = performance.now() / 1000;
    const t = now - start;
    const dt = Math.min(.05, now - last);
    last = now;
    if (finished) return;
    requestAnimationFrame(frame);

    g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    g.clearRect(0, 0, W, H);
    const since = opened === null ? null : t - opened;

    if (since === null || since < 1.2) drawGift(t, since);
    if (since !== null) drawPicture(since);
    else if (preparing) {
      // Upload the picture before the burst so the first growing frame is not late.
      g.globalAlpha = .01;
      g.drawImage(preparing, 0, 0, 1, 1);
      g.globalAlpha = 1;
    }
    drawParticles(confetti, dt, H * 1.1, 1.1);

    const santa = sleighAt(t);
    const flying = santa.x + 155 * unit > 0;
    if (flying) {
      addDust(santa.x + between(52, 95) * unit, santa.y + 22 * unit, dt);
      g.save();
      g.translate(Math.round(santa.x), Math.round(santa.y));
      g.scale(unit, unit);
      drawSleigh(g, t / SOUND_LENGTH, false, false);
      g.restore();
    }
    drawParticles(dust, dt, 8, .4);

    if (!landed && t >= SETTLED) {
      landed = true;
      intro.landed();
    }
    if (!grown && since !== null && since >= (picture ? BURST + GROWTH + .03 : .3)) {
      grown = true;
      intro.grown();
    }
    const quiet = sound.paused || sound.ended || t > SOUND_LENGTH + .5;
    if (grown && !picture && !flying && !dust.length && !confetti.length && quiet) {
      finished = true;
      intro.done();
    }
  }

  intro.onStart(() => {
    resize();
    start = last = performance.now() / 1000;
    sound.play().catch(() => {}); // The flight also works without an audio device.
    frame();
  });

  intro.onOpen(async data => {
    if (data) {
      try {
        const image = await createImageBitmap(new Blob([data.image], { type: 'image/png' }));
        preparing = image;
        await new Promise(resolve => setTimeout(resolve, 60));
        picture = { image, rect: data.rect, radius: data.radius };
      } catch (error) {
        console.error('Could not show the launcher picture:', error);
      }
    }
    opened = performance.now() / 1000 - start;
    const gift = giftAt(opened);
    throwConfetti(gift.x, gift.y - box.height * gift.size);
  });

  intro.onSwap(() => { swapped = performance.now() / 1000; });

  resize();
  // Start with the sound decoded, but do not wait long for it.
  Promise.race([
    new Promise(resolve => {
      sound.addEventListener('canplaythrough', resolve, { once: true });
      sound.addEventListener('error', resolve, { once: true });
    }),
    new Promise(resolve => setTimeout(resolve, 600))
  ]).then(() => intro.ready());
})();
