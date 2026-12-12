// Pixel-art drawing toolkit. Everything is drawn at a low native resolution with whole-pixel
// fills (no anti-aliasing), then the canvas is scaled up by an integer factor with CSS.

// Isometric projection of the floor plan (contract.js: x runs rear -> nose, y across the ship).
// The ship runs from the bottom-left (engine) to the top-right (nose).
export const ISO = { half: 7, quarter: 3.5, lift: 8 }; // px per meter: across, down, and per meter of height

export function makeProjection() {
  const origin = { x: 0, y: 0 };
  const project = (x, y, z = 0) => ({
    x: origin.x + (x + y) * ISO.half,
    y: origin.y + (y - x) * ISO.quarter - z * ISO.lift,
  });
  // Screen (native px) -> floor plan at z = 0.
  const unproject = (sx, sy) => {
    const a = (sx - origin.x) / ISO.half;     // x + y
    const b = (sy - origin.y) / ISO.quarter;  // y - x
    return { x: (a - b) / 2, y: (a + b) / 2 };
  };
  return { origin, project, unproject };
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas: c, ctx };
}

export const hex = (c) => (typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c);

// Darken (f < 1) or lighten (f > 1) a color.
export function shade(color, f) {
  const n = parseInt(hex(color).slice(1), 16);
  const ch = (s) => {
    const v = (n >> s) & 255;
    return Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1));
  };
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

// Convex or concave polygon, filled by scanline at pixel centers (shared edges never gap).
export function fillPoly(ctx, pts, color) {
  ctx.fillStyle = hex(color);
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  for (let y = Math.ceil(minY - 0.5); y <= Math.floor(maxY - 0.5); y++) {
    const cy = y + 0.5;
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a.y <= cy && b.y > cy) || (b.y <= cy && a.y > cy)) xs.push(a.x + ((cy - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.ceil(xs[i] - 0.5), x1 = Math.ceil(xs[i + 1] - 0.5);
      if (x1 > x0) ctx.fillRect(x0, y, x1 - x0, 1);
    }
  }
}

export function fillEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = hex(color);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const half = rx * Math.sqrt(1 - dy * dy);
    const x0 = Math.round(cx - half), x1 = Math.round(cx + half);
    if (x1 > x0) ctx.fillRect(x0, y, x1 - x0, 1);
  }
}

// One-pixel-wide ellipse outline.
export function ringEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = hex(color);
  const inside = (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx); x++) {
      if (inside(x, y) && !(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1))) ctx.fillRect(x, y, 1, 1);
    }
  }
}

// Bresenham line; dash = [on, off] in pixels.
export function line(ctx, x0, y0, x1, y1, color, dash = null, phase = 0) {
  ctx.fillStyle = hex(color);
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, i = 0;
  for (;;) {
    if (!dash || (i + phase) % (dash[0] + dash[1]) < dash[0]) ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    i++;
  }
}

// Dark 1px outline around every opaque pixel of a sprite canvas.
export function outline(canvas, color = '#14182e') {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const a = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? img.data[(y * w + x) * 4 + 3] : 0);
  ctx.fillStyle = hex(color);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (a(x, y) === 0 && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

// Sprite from a character grid: each char maps to a color in `colors` ('.' is transparent).
export function gridSprite(rows, colors, withOutline = false) {
  const { canvas, ctx } = makeCanvas(rows[0].length + 2, rows.length + 2);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (colors[ch]) { ctx.fillStyle = hex(colors[ch]); ctx.fillRect(x + 1, y + 1, 1, 1); }
  }));
  return withOutline ? outline(canvas) : canvas;
}

// Isometric box between plan corners (x0, y0)-(x1, y1) and heights z0..z1.
// Visible faces: top, the +y face (lower right) and the -x face (lower left).
export function isoBox(ctx, P, x0, y0, x1, y1, z0, z1, color, { top, right, left } = {}) {
  fillPoly(ctx, [P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1)], left ?? shade(color, 0.6));
  fillPoly(ctx, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], right ?? shade(color, 0.8));
  fillPoly(ctx, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top ?? color);
}

// Upright cylinder centred on plan (x, y), radius r meters, heights z0..z1.
export function isoCylinder(ctx, P, x, y, r, z0, z1, color, top = null) {
  const b = P(x, y, z0), t = P(x, y, z1);
  const rx = r * ISO.half * Math.SQRT2, ry = r * ISO.quarter * Math.SQRT2;
  fillEllipse(ctx, b.x, b.y, rx, ry, shade(color, 0.7));
  const left = Math.round(b.x - rx), w = Math.round(b.x + rx) - left;
  const y0 = Math.round(t.y), h = Math.round(b.y) - y0;
  ctx.fillStyle = shade(color, 0.7);
  ctx.fillRect(left, y0, w, h);
  ctx.fillStyle = hex(color);
  ctx.fillRect(left + Math.round(w * 0.3), y0, Math.round(w * 0.55), h);
  ctx.fillStyle = shade(color, 1.35);
  ctx.fillRect(left + Math.round(w * 0.42), y0, Math.max(1, Math.round(w * 0.1)), h);
  fillEllipse(ctx, t.x, t.y, rx, ry, top ?? shade(color, 1.15));
}
