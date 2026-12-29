// Art coordinates are those of the 1448 × 1086 Lohen illustration.
// Share the launcher's frame clock and keep the original image as a still fallback.
function createBellaMotion(art, surface) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const width = 1448, height = 1086;
  let g, layers;
  let lastFrame = 0, time = 0, nextBlink = 1.65, doubleBlink = false;

  // Cache only the bounds of each articulated piece. The soft margins overlap
  // adjacent cloth, hair and sky so the small rotations never reveal a cut edge.
  function piece(x, y, w, h, contour, softness) {
    const bitmap = document.createElement('canvas');
    bitmap.width = w;
    bitmap.height = h;
    const p = bitmap.getContext('2d');
    p.translate(-x, -y);
    if (softness) p.filter = 'blur(' + softness + 'px)';
    p.fill(new Path2D(contour));
    p.filter = 'none';
    p.globalCompositeOperation = 'source-in';
    p.drawImage(art, x, y, w, h, x, y, w, h);
    return { bitmap, x, y };
  }

  function prepare() {
    surface.width = width;
    surface.height = height;
    return {
      chest: piece(390, 0, 1058, 1020,
        'M595 -60 H1510 V995 L708 962 540 774 641 708 641 682 487 673 501 568 594 552Z', 19),
      head: piece(605, 0, 790, 562,
        'M638 -32 H1370 V346 L1255 458 1167 477 1068 539 1000 511 930 488 799 472 647 371Z', 8),
      leftLock: piece(673, 6, 276, 184,
        'M696 178 Q700 61 845 30 L924 48 937 105 849 88 Q786 91 744 175Z', 6),
      rightLocks: piece(1132, 77, 235, 255,
        'M1154 94 L1320 92 1346 299 1264 308 1182 246Z', 9),
      fringe: piece(940, 278, 142, 137,
        'M964 311 L995 295 Q1020 360 1076 377 L1074 402 Q1002 397 964 311Z', 3),
      pendant: piece(1185, 406, 42, 128,
        'M1201 413 L1187 452 1193 462 1213 529 1222 445 1206 414Z', 0),
      hand: piece(577, 455, 509, 595,
        'M738 621 L748 570 838 546 896 477 962 530 1037 551 1029 709 933 750 826 900 803 988 668 982 618 834 644 717Z', 9)
    };
  }

  function paint(part) {
    g.drawImage(part.bitmap, part.x, part.y);
  }

  function pivot(x, y, radians) {
    g.translate(x, y);
    g.rotate(radians);
    g.translate(-x, -y);
  }

  function swing(part, x, y, radians) {
    g.save();
    pivot(x, y, radians);
    paint(part);
    g.restore();
  }

  function fill(path, color) {
    g.fillStyle = color;
    g.fill(new Path2D(path));
  }

  function gradient(x, y, endX, endY, ...colors) {
    const ramp = g.createLinearGradient(x, y, endX, endY);
    colors.forEach((color, i) => ramp.addColorStop(i / (colors.length - 1), color));
    return ramp;
  }

  // Work in quarter-pixel units in a small rectangle around the eyes.
  // Move the upper lid and outer lashes over the iris, keeping the iris round.
  function eyes(closed) {
    if (closed <= 0) return;
    g.save();
    g.translate(870, 280);
    g.scale(.25, .25);
    g.globalAlpha = Math.min(1, closed * 5);
    const mix = (a, b) => a + (b - a) * closed;
    const contour = (open, shut) => open.map((v, i) => mix(v, shut[i])).join(' ');

    // Paint skin inside each socket, under the bangs and above the beauty mark.
    const far = 'M115 351 Q201 306 321 301 L356 330 393 366 398 421 Q308 481 195 486 L124 418Z';
    const near = 'M655 263 Q700 169 886 124 L994 105 1017 139 1048 230 Q917 329 684 313Z';
    // The pointed outer lash ends over the blue lock at the temple.
    fill('M996 104 L1061 111 1058 168 1027 183Z',
      gradient(1012, 122, 1059, 112, '#283348', '#627c95', '#354d69'));
    fill(far, gradient(121, 380, 396, 391, '#85576c', '#cba6b3', '#e2c4ca', '#e7cbd0'));
    fill(near, gradient(690, 285, 1039, 186, '#e6cbd1', '#f1d8da', '#ebcbd1', '#c9a4b3'));

    const left = 'M120 ' + mix(408, 418) + ' C' +
      contour([190, 373, 307, 329, 395, 373], [191, 476, 322, 445, 395, 395]);
    const right = 'M684 294 C' +
      contour([763, 182, 918, 174, 1016, 158], [767, 313, 929, 281, 1016, 222]);

    // Reveal the part of the source below each moving lash. Restore the
    // narrow foreground locks separately so they occlude the moving lids.
    function reveal(path, opacity = 1) {
      g.save();
      g.globalAlpha *= opacity;
      g.clip(new Path2D(path));
      g.drawImage(art, 870, 280, 294, 160, 0, 0, 1176, 640);
      g.restore();
    }
    const opening = Math.min(1, (1 - closed) * 5);
    if (opening > 0) {
      reveal(left + ' L396 413 Q288 478 197 467 L119 419Z', opening);
      reveal(right + ' L1037 222 Q923 304 685 310Z', opening);
    }

    // Soft lid folds, tapered lash bands and the short outer lashes.
    fill('M163 325 Q258 281 318 295 Q249 297 163 333Z', '#86556382');
    fill('M662 245 Q705 147 930 118 Q703 159 662 245Z', '#9e616d80');
    const ink = gradient(691, 276, 739, 441, '#261626', '#120f1f', '#522734');
    fill(left + ' C' + contour([341, 273, 191, 336, 99, 402], [315, 430, 194, 447, 96, 396]) +
      ' L128 ' + mix(400, 424) + 'Z', ink);
    fill(right + ' Q1036 ' + mix(151, 211) + ' 1056 ' + mix(124, 197) +
      ' C' + contour([921, 120, 746, 161, 684, 294], [951, 244, 779, 297, 684, 294]) + 'Z', ink);
    if (closed > .5) {
      g.save();
      g.globalAlpha = (closed - .5) * 2;
      g.translate(0, (closed - 1) * 54);
      fill('M971 241 Q998 241 1015 251 L990 231Z M936 254 L967 269 953 248Z', '#402032');
      fill('M154 432 L139 450 171 437Z M192 444 L183 465 208 443Z', '#402032');
      g.restore();
    }
    reveal('M133 313 L160 309 Q171 408 215 467 Q156 408 133 313Z');
    reveal('M922 95 L949 94 Q967 230 918 305 Q958 221 922 95Z');
    g.restore();
  }

  function glint(x, y, size, alpha) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    g.globalAlpha = alpha;
    fill('M0 -1 Q.08 -.08 .68 0 Q.08 .08 0 1 Q-.08 .08 -.68 0 Q-.08 -.08 0 -1Z', '#edfaff');
    g.restore();
  }

  function flower(t) {
    const light = .5 + .5 * Math.sin(t * 1.73 - 1.2);
    g.save();
    g.globalCompositeOperation = 'screen';
    const aura = g.createRadialGradient(891, 620, 5, 891, 620, 125 + light * 42);
    aura.addColorStop(0, '#c2faff');
    aura.addColorStop(.49, '#60bcff99');
    aura.addColorStop(1, '#3e76ef00');
    g.fillStyle = aura;
    g.globalAlpha = .14 + light * .43;
    g.fillRect(715, 442, 355, 360);

    // A few short-lived ice motes rise from the petal edges.
    for (let i = 0; i < 7; i++) {
      const age = (t * .31 + i / 7) % 1;
      const shimmer = Math.sin(Math.PI * age) ** 2;
      const x = 884 + 109 * Math.sin(i * 2.4) + 13 * Math.sin(age * 4 + i);
      const y = 608 + 63 * Math.cos(i * 2.4) - age * 119;
      glint(x, y, 2 + shimmer * (i % 3 + 2), shimmer * .92);
    }
    glint(896, 520, 4 + light * 10, light);
    g.restore();
  }

  function pose(t, blink) {
    // The ribcage leads. The neck compensates, with the wrist and the
    // pendulum of the earring following a fraction of a second later.
    const phase = t * 1.32 + .21 * Math.sin(t * .66);
    const breath = .5 - .5 * Math.cos(phase + .18 * Math.sin(phase));
    const breeze = Math.sin(t * 1.91) + .35 * Math.sin(t * 3.12);
    g.drawImage(art, 0, 0);

    g.save();
    // Keep a small allowance for the right edge of the rotating shoulder.
    g.translate(3, 1.5 - 5.2 * breath);
    pivot(1050, 985, .004 * Math.sin(phase));
    paint(layers.chest);
    // Conceal the stationary tip on the shoulder beneath the swinging crystal.
    const lining = gradient(1200, 432, 1216, 510, '#112646', '#344577', '#929de1');
    fill('M1189 447 L1185 453 1211 531 1216 531 1224 444Z', lining);

    g.save();
    pivot(1080, 522, .010 * Math.sin(phase - .36) + .006 * Math.sin(.81 * t));
    paint(layers.head);
    eyes(blink);
    const reflection = Math.max(0, Math.sin(t * 1.73 - 1.2)) ** 3 * (1 - blink) ** 4;
    glint(1085, 332, 3.4, reflection * .8);
    glint(949, 373, 2.6, reflection * .7);
    swing(layers.leftLock, 914, 83, .026 * breeze);
    swing(layers.rightLocks, 1165, 163, .029 * Math.sin(t * 1.91 - .49) + .012 * Math.sin(phase));
    swing(layers.fringe, 988, 317, .018 * Math.sin(phase - .64));

    // The dark cloth behind the crystal is briefly exposed as it swings.
    fill('M1200 414 L1186 451 1213 529 1223 444 1207 413Z', lining);
    g.save();
    pivot(1203, 413, .036 * Math.sin(phase - .87) + .013 * Math.sin(3.75 * t));
    paint(layers.pendant);
    glint(1201, 450, 7, Math.max(0, Math.sin(t * 2.18)) ** 6);
    g.restore();
    g.restore();

    pivot(736, 914, .009 * Math.sin(phase - .68));
    paint(layers.hand);
    flower(t);
    g.restore();
  }

  // Quick close, short contact, slower reopen. Occasionally blink twice.
  function eyelids() {
    const age = time - nextBlink;
    if (age < 0) return 0;
    if (age < .092) return Math.sin(age / .092 * Math.PI / 2);
    if (age < .144) return 1;
    if (age < .318) return Math.cos((age - .144) / .174 * Math.PI / 2) ** 2;
    doubleBlink = !doubleBlink && Math.random() < .16;
    nextBlink = time + (doubleBlink ? .12 : 2.6 + Math.random() * 3.2);
    return 0;
  }

  function tick(now) {
    if (reduced.matches) return stop();
    if (!art.complete || art.naturalWidth !== width || art.naturalHeight !== height) return;
    if (g === undefined) g = surface.getContext('2d', { alpha: false });
    if (!g) return;
    const elapsed = now - lastFrame;
    if (lastFrame && elapsed < 32) return;
    // Freeze time across minimize, sleep and gameplay instead of skipping poses.
    if (lastFrame) time += Math.min(elapsed, 66) / 1000;
    lastFrame = now;
    if (!layers) layers = prepare();
    pose(time, eyelids());
    if (surface.hidden) {
      surface.hidden = false;
      art.hidden = true;
    }
  }

  function stop() {
    if (!layers) return;
    art.hidden = false;
    surface.hidden = true;
    surface.width = 0;
    layers = null;
    lastFrame = time = 0;
    nextBlink = 1.65;
    doubleBlink = false;
  }

  return { tick, stop };
}
