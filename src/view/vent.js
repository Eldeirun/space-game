// Easter egg: a floor vent in a quiet corner of the deck. Every 25-60 s of play, the grate slides
// aside and a shadowy something with glowing eyes peeks out, looks around, and ducks back down.
import { fillPoly, fillEllipse, line, shade, hex } from './pixel.js';
import { PALETTE } from './world.js';

const VENT = { x: -9, y: -4.5 };      // back-left corner: no station, path or prop near it
const HALF = { x: 0.7, y: 0.5 };      // grate half size, m
const PEEK = { rise: 0.5, look: 2.2, sink: 0.4 }; // seconds
const PEEK_LEN = PEEK.rise + PEEK.look + PEEK.sink;

const corners = (P, cx, cy, z = 0) => [
  P(cx - HALF.x, cy - HALF.y, z), P(cx + HALF.x, cy - HALF.y, z),
  P(cx + HALF.x, cy + HALF.y, z), P(cx - HALF.x, cy + HALF.y, z),
];

function drawGrate(ctx, P, cx, cy, z) {
  fillPoly(ctx, corners(P, cx, cy, z), shade(PALETTE.hull, 1.25));
  for (let k = -2; k <= 2; k++) { // slats across the grate
    const a = P(cx + k * 0.25, cy - HALF.y + 0.12, z), b = P(cx + k * 0.25, cy + HALF.y - 0.12, z);
    line(ctx, a.x, a.y, b.x, b.y, PALETTE.outline);
  }
}

// The lurker: a dark round head with two blinking, glowing eyes and little horns. `rise` 0..1.
function drawLurker(ctx, P, t, rise, look) {
  const c = P(VENT.x, VENT.y);
  const cx = Math.round(c.x), y = Math.round(c.y + 4 - rise * 12);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 20, 0, 40, Math.round(c.y + 2)); // only the part above the hole's front lip
  ctx.clip();
  ctx.fillStyle = '#1a1030';
  ctx.fillRect(cx - 5, y - 9, 1, 3); ctx.fillRect(cx + 4, y - 9, 1, 3); // horns
  fillEllipse(ctx, cx, y, 6, 5.5, 0x1a1030);
  fillEllipse(ctx, cx, y + 6, 7, 4, 0x1a1030);
  const blink = Math.sin(t * 3.1) > 0.95;
  const ex = Math.round(look * 2);
  ctx.fillStyle = hex(0xf4ff5a);
  for (const s of [-1, 1]) {
    const x = cx + s * 3 + ex - 1;
    if (blink) ctx.fillRect(x, y - 1, 3, 1);
    else { ctx.fillRect(x, y - 2, 3, 3); ctx.fillStyle = '#ff3a3a'; ctx.fillRect(x + 1 + Math.sign(look), y - 1, 1, 1); ctx.fillStyle = hex(0xf4ff5a); }
  }
  ctx.restore();
}

export function createVent() {
  let next = 20 + Math.random() * 20; // seconds of play until the first peek
  let clock = 0, peekAt = null;

  return {
    // The clock runs only while playing, so peeks never happen behind a menu.
    update(realDt, playing) {
      if (!playing) return;
      clock += realDt;
      if (peekAt == null && clock >= next) peekAt = clock;
      if (peekAt != null && clock - peekAt > PEEK_LEN) {
        peekAt = null;
        next = clock + 25 + Math.random() * 35;
      }
    },

    // Drawn with the floor: the grate, or the open hole and the slid-aside grate while peeking.
    drawFloor(ctx, P) {
      const p = peekAt == null ? -1 : clock - peekAt;
      const open = p < 0 ? 0 : Math.min(1, p / 0.25, (PEEK_LEN - p) / 0.25); // slide 0..1
      if (open > 0) fillPoly(ctx, corners(P, VENT.x, VENT.y), 0x05040c);
      drawGrate(ctx, P, VENT.x + open * HALF.x * 1.6, VENT.y, 0.02);
    },

    drawable(P, t) {
      if (peekAt == null) return null;
      const p = clock - peekAt;
      const rise = p < PEEK.rise ? p / PEEK.rise : p < PEEK.rise + PEEK.look ? 1 : Math.max(0, (PEEK_LEN - p) / PEEK.sink);
      const look = p < PEEK.rise + 0.5 ? 0 : Math.sin((p - PEEK.rise) * 2.6) > 0 ? 1 : -1; // glance left and right
      return { depth: P(VENT.x, VENT.y).y, draw: (ctx) => drawLurker(ctx, P, t, Math.max(0, Math.min(1, rise)), look) };
    },
  };
}
