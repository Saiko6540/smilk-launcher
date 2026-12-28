// Background scene of the Create KNF pack: an airship over a river valley.
// Everything snaps to a coarse pixel grid. `light` follows the color theme.
const drawKnfScene = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const P = 4; // size of one art pixel

  const night = {
    sky: ['#071a2b', '#0d3346', '#1f5d66', '#e0915a'], glow: '255, 178, 102', sun: '#ffd9a0',
    cloud: ['#25586599', '#3f7d85aa', '#6ba6a2aa'], far: '#1c4a58', snow: '#a9d3d4', mid: '#123a41',
    near: '#0b2a2d', grass: '#1c5a4c', bank: '#133f38', river: '#1b6f86', foam: '#8fe3e6', stars: true
  };
  const day = {
    sky: ['#7cc4ee', '#aee0f6', '#dbf3f5', '#ffe9c9'], glow: '255, 236, 178', sun: '#fff6d2',
    cloud: ['#ffffffa6', '#ffffffcc', '#fffffff0'], far: '#8fbccb', snow: '#ffffff', mid: '#6fae9a',
    near: '#4f9680', grass: '#7cc48c', bank: '#5da877', river: '#4fb4d8', foam: '#eafcff', stars: false
  };

  const clouds = Array.from({ length: 9 }, (_, i) => ({
    x: (i * 0.137 + 0.05) % 1, y: 0.07 + (i * 0.083) % 0.38, w: 22 + (i * 7) % 20, layer: i % 3
  }));

  let time = 0;
  const snap = n => Math.round(n / P) * P;

  function ridge(ctx, W, H, base, height, step, seed, color, snowColor) {
    for (let x = 0; x < W; x += step) {
      const wave = Math.abs(Math.sin(x * 0.0042 + seed)) * 0.65 + Math.abs(Math.sin(x * 0.011 + seed * 2.3)) * 0.35;
      const top = snap(base - wave * height);
      ctx.fillStyle = color;
      ctx.fillRect(x, top, step, H - top);
      if (snowColor && wave > 0.62) {
        ctx.fillStyle = snowColor;
        ctx.fillRect(x, top, step, snap((wave - 0.6) * height * 0.7) + P);
      }
    }
  }

  function cloud(ctx, x, y, w, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * P, 3 * P);
    ctx.fillRect(x + 4 * P, y - 2 * P, (w - 10) * P, 2 * P);
    ctx.fillRect(x + 8 * P, y - 4 * P, (w - 18) * P, 2 * P);
  }

  function propeller(ctx, x, y, size, turn) {
    // The blades look shorter as they turn away.
    const reach = Math.max(P, snap(Math.abs(Math.cos(turn)) * size));
    ctx.fillStyle = '#d9e6e8';
    ctx.fillRect(x, y - reach, P, reach * 2);
    ctx.fillStyle = '#f0b04c';
    ctx.fillRect(x - P, y - P, P * 2, P * 2);
  }

  function airship(ctx, x, y, s, turn) {
    const r = (color, a, b, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + a * s, y + b * s, w * s, h * s); };
    // Envelope: rows of a long rounded balloon with wool stripes.
    const rows = [[14, 30], [8, 42], [4, 50], [1, 56], [0, 58], [0, 58], [1, 56], [4, 50], [8, 42], [14, 30]];
    rows.forEach(([a, w], i) => r(i < 2 ? '#f6e3bd' : i < 6 ? '#e8c990' : '#c79c60', a, i * 2, w, 2));
    for (const a of [12, 27, 42]) rows.forEach(([b, w], i) => { if (a >= b && a + 5 <= b + w) r(i < 6 ? '#d9573f' : '#a93c30', a, i * 2, 5, 2); });
    // Tail fins
    r('#a93c30', 54, 3, 8, 3); r('#a93c30', 54, 14, 8, 3); r('#d9573f', 58, 8, 8, 4);
    // Ropes and brass frame
    for (const a of [15, 26, 37]) r('#6b4a2c', a, 20, 1, 5);
    r('#e2a143', 11, 25, 31, 1);
    // Cabin
    r('#7a4b2a', 11, 26, 31, 8); r('#8f5c35', 9, 27, 3, 4); r('#5a351d', 13, 34, 27, 2);
    for (const a of [14, 20, 26, 32]) { r('#3a2416', a, 28, 4, 4); r('#ffe39a', a, 28, 3, 3); }
    // Engine
    r('#77868b', 42, 28, 6, 4); r('#4c5a5f', 42, 31, 6, 1);
    propeller(ctx, x + 49 * s, y + 30 * s, 9 * s, turn);
  }

  function plane(ctx, x, y, turn) {
    const r = (color, a, b, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + a * 3, y + b * 3, w * 3, h * 3); };
    r('#d9573f', 3, 4, 22, 4); r('#a93c30', 5, 8, 16, 1); r('#e8c990', 8, 1, 10, 2); r('#c79c60', 8, 9, 11, 2);
    r('#6b4a2c', 10, 3, 1, 6); r('#6b4a2c', 16, 3, 1, 6); r('#bfeaf0', 14, 2, 3, 2); r('#d9573f', 23, 1, 3, 4);
    propeller(ctx, x + 6, y + 18, 14, turn);
  }

  // A walking machine that crosses the far bank.
  function walker(ctx, x, y, phase) {
    const r = (color, a, b, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + a * 3, y + b * 3, w * 3, h * 3); };
    for (let i = 0; i < 4; i++) {
      const swing = Math.round(Math.sin(phase + i * Math.PI / 2 * 3) * 2);
      const lift = Math.max(0, Math.round(Math.cos(phase + i * Math.PI / 2 * 3) * 2));
      r('#4c5a5f', 2 + i * 5, 8, 1, 4);
      r('#77868b', 2 + i * 5 + swing, 12, 1, 6 - lift);
      r('#33413f', 1 + i * 5 + swing, 18 - lift, 3, 1);
    }
    r('#7a4b2a', 0, 3, 20, 5); r('#e2a143', 0, 7, 20, 1); r('#5a351d', 4, 0, 9, 3);
    r('#ffe39a', 6, 1, 2, 2); r('#ffe39a', 10, 1, 2, 2); r('#77868b', 16, -3, 2, 6);
  }

  return function (ctx, W, H, light) {
    if (!still.matches) time += 1 / 60;
    const c = light ? day : night;
    const horizon = snap(H * 0.62), bank = snap(H * 0.74);

    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    c.sky.forEach((color, i) => sky.addColorStop([0, 0.4, 0.75, 1][i], color));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon + P);

    if (c.stars) for (let i = 0; i < 46; i++) {
      ctx.fillStyle = `rgba(214, 244, 240, ${0.2 + 0.4 * Math.abs(Math.sin(time * 0.8 + i))})`;
      ctx.fillRect(snap((i * 173.3 + 41) % W), snap((i * 61.7 + 19) % (H * 0.36)), 2, 2);
    }

    const sunX = snap(W * 0.88), sunY = snap(horizon - H * 0.17);
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 210);
    glow.addColorStop(0, `rgba(${c.glow}, .55)`);
    glow.addColorStop(1, `rgba(${c.glow}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 210, sunY - 210, 420, 420);
    ctx.fillStyle = c.sun;
    ctx.fillRect(sunX - 24, sunY - 24, 48, 48);

    const drift = layer => clouds.forEach(k => {
      if (k.layer !== layer) return;
      const span = W + 260;
      cloud(ctx, snap((k.x * span + time * (4 + layer * 5)) % span - 200), snap(k.y * H), k.w, c.cloud[layer]);
    });
    drift(0);
    ridge(ctx, W, H, horizon + 10, H * 0.23, 12, 0.9, c.far, c.snow);
    drift(1);
    ridge(ctx, W, H, horizon + 34, H * 0.12, 8, 2.4, c.mid);

    const planeSpan = W + 500;
    plane(ctx, snap(W + 100 - (time * 34 + 300) % planeSpan), snap(H * 0.13 + Math.sin(time * 0.9) * 8), time * 26);
    airship(ctx, snap(W * 0.71 + Math.sin(time * 0.16) * 14), Math.round(H * 0.19 + Math.sin(time * 0.7) * 7), 4, time * 14);
    drift(2);

    ridge(ctx, W, H, bank - 6, H * 0.05, 8, 4.1, c.near);
    walker(ctx, snap(W * 0.98 - (time * 9) % (W * 0.72)), bank - 57, time * 4);

    // River between two banks, with foam that runs downstream.
    ctx.fillStyle = c.grass;
    ctx.fillRect(0, bank, W, 12);
    ctx.fillStyle = c.river;
    ctx.fillRect(0, bank + 12, W, H * 0.09);
    ctx.fillStyle = c.foam;
    for (let i = 0; i < 34; i++) {
      const row = i % 5, w = 12 + (i * 11) % 34;
      ctx.globalAlpha = 0.25 + (i % 4) * 0.14;
      ctx.fillRect(snap((i * 97.3 + time * (26 + row * 9)) % (W + 60) - 60), snap(bank + 18 + row * H * 0.016), w, P / 2);
    }
    ctx.globalAlpha = 1;
    const shore = snap(bank + 12 + H * 0.09);
    ctx.fillStyle = c.grass;
    ctx.fillRect(0, shore, W, 10);
    ctx.fillStyle = c.bank;
    ctx.fillRect(0, shore + 10, W, H - shore);
    ctx.fillStyle = c.grass;
    for (let x = 6; x < W; x += 22) ctx.fillRect(x, shore - 4 - (x % 3) * 2, P, 8);
  };
})();
