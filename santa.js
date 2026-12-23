// Pixel art shared by the launcher's winter decorations and the startup intro.
const santaArt = (() => {
  function block(g, color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function glow(g, x, y, radius, color) {
    const paint = g.createRadialGradient(x, y, 0, x, y, radius);
    paint.addColorStop(0, color + 'e0');
    paint.addColorStop(.32, color + '66');
    paint.addColorStop(1, color + '00');
    block(g, paint, x - radius, y - radius, radius * 2, radius * 2);
  }

  function present(g, x, y, width, height, box, ribbon) {
    const middle = x + Math.round(width / 2);
    block(g, box, x, y, width, height);
    block(g, '#07152e50', x + width - 3, y, 3, height);
    block(g, '#07152e65', x, y + 3, width, 1);
    block(g, box, x - 1, y, width + 2, 3);
    block(g, '#fff5d24a', x - 1, y, width + 2, 1);
    block(g, ribbon, middle - 1, y, 2, height);
    block(g, ribbon, middle - 4, y - 2, 8, 2);
    block(g, ribbon, middle - 3, y - 3, 2, 1);
    block(g, ribbon, middle + 1, y - 3, 2, 1);
  }

  // Faces left, about 90 units wide plus a 60 unit trail. p is the progress of the
  // flight and drives the gallop. gift is the loose present the intro throws out.
  function drawSleigh(g, p, still, gift = true) {
    g.save();
    // Two little reindeer, galloping in opposite phases.
    for (let i = 0; i < 2; i++) {
      const dx = i * 24;
      const lift = still ? 0 : Math.round(Math.sin(p * 86 + i * 3) * 2);
      const dy = lift + i * 2;
      block(g, '#fdda8c', dx + 10, dy + 11, 21, 1);
      block(g, '#8f5539', dx + 4, dy + 6, 6, 8);
      block(g, '#b47943', dx + 7, dy + 10, 13, 6);
      block(g, '#d6985f', dx + 1, dy + 5, 8, 5);
      block(g, '#fffbea', dx + 3, dy + 6, 1, 1);
      block(g, '#6c4026', dx + 6, dy + 1, 2, 4);
      block(g, '#6c4026', dx + 8, dy + 3, 4, 1);
      block(g, '#6c4026', dx + 11, dy, 1, 3);
      block(g, '#ffe4b9', dx + 19, dy + 9, 2, 3);
      block(g, '#d73044', dx + 4, dy + 10, 5, 2);
      block(g, '#643d28', dx + 7 - lift, dy + 15, 2, 4);
      block(g, '#643d28', dx + 17 + lift, dy + 15, 2, 4);
    }
    glow(g, 1, 9, 6, '#ff4d2e');
    block(g, '#ff483d', 0, 8, 2, 2);
    block(g, '#eaa748', 77, 8, 10, 8);
    if (gift) present(g, 70, 8, 9, 8, '#059472', '#fccc59');
    block(g, '#e93447', 57, 7, 12, 11);
    block(g, '#f8c59c', 57, 3, 9, 6);
    block(g, '#43182a', 58, 5, 1, 1);
    block(g, '#ffffe9', 55, 7, 9, 4);
    block(g, '#ffffe9', 57, 10, 4, 3);
    block(g, '#ff3147', 58, -1, 10, 4);
    block(g, '#ff3147', 64, 1, 6, 3);
    block(g, '#fffde3', 56, 2, 11, 2);
    block(g, '#fffde3', 69, 3, 3, 3);
    block(g, '#b51335', 52, 15, 36, 6);
    block(g, '#f9433e', 51, 14, 37, 3);
    block(g, '#ffdc7a', 50, 13, 39, 1);
    block(g, '#ffdc7a', 59, 21, 2, 2);
    block(g, '#ffdc7a', 81, 21, 2, 2);
    block(g, '#ffdc7a', 51, 23, 37, 1);
    block(g, '#ffdc7a', 49, 20, 2, 3);
    for (let i = 0; i < 20; i++) {
      g.globalAlpha = 1 - i / 20;
      block(g, '#fff3ac', 90 + i * 3, 17 + Math.sin(i * 7 + (still ? 0 : p * 41)) * 5, 1, 1);
    }
    g.restore();
  }

  return { block, glow, present, drawSleigh };
})();
