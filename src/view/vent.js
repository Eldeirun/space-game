// Easter egg: a floor vent in a quiet corner of the deck. Every 25-60 s of play its grate swings
// open on a hinge and a scruffy Christmas stowaway peeks out: wearing a stolen Santa hat and
// clutching a pinched present, it grins slyly, glances around, and ducks back down.
import { fillPoly, fillEllipse, line, shade, hex } from './pixel.js';
import { PALETTE } from './world.js';

const VENT = { x: -9, y: -4.5 };      // back-left corner: no station, path or prop near it
const HALF = { x: 0.8, y: 0.6 };      // grate half size, m
// Peek timeline, seconds: lid opens, stowaway rises, looks around, sinks, lid closes.
const T = { open: 0.3, rise: 0.5, look: 2.6, sink: 0.4, close: 0.3 };
const PEEK_LEN = T.open + T.rise + T.look + T.sink + T.close;
const LID_OPEN = 1.95; // radians: swung up past vertical, leaning back on its hinge

const FUR = 0x9a8f3c, FUR_DARK = 0x6b6228, FUR_LIGHT = 0xc4b85a;
const HAT = 0xd6455d, TRIM = 0xf5f1e8;

// The grate, hinged on its back edge (low y). angle 0 = closed flat, LID_OPEN = open.
function drawLid(ctx, P, angle) {
  const hy = VENT.y - HALF.y, len = HALF.y * 2;
  const at = (u, v) => P(VENT.x + u, hy + v * len * Math.cos(angle), 0.02 + v * len * Math.sin(angle));
  fillPoly(ctx, [at(-HALF.x, 0), at(HALF.x, 0), at(HALF.x, 1), at(-HALF.x, 1)], shade(PALETTE.hull, 1.25));
  for (let k = -2; k <= 2; k++) { // slats
    const a = at(k * 0.28, 0.12), b = at(k * 0.28, 0.88);
    line(ctx, a.x, a.y, b.x, b.y, PALETTE.outline);
  }
}

// The stowaway. rise 0..1 (how far out of the vent), look -1..1 (eyes left/right).
function drawStowaway(ctx, P, t, rise, look) {
  const c = P(VENT.x, VENT.y);
  const cx = Math.round(c.x), lip = Math.round(c.y + 3); // hole's front edge on screen
  const y = Math.round(lip + 6 - rise * 22);              // centre of the head
  const px = (x, yy, w, h, col) => { ctx.fillStyle = hex(col); ctx.fillRect(x, yy, w, h); };
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 40, 0, 80, lip); // only what's above the vent's front lip shows
  ctx.clip();

  // Shoulders, and a shaggy head with tufts all round.
  fillEllipse(ctx, cx, y + 13, 11, 6, FUR_DARK);
  fillEllipse(ctx, cx, y, 9, 8, FUR);
  for (let k = 0; k < 14; k++) { // tufts poke out past the outline
    const a = (k / 14) * Math.PI * 2, r = 9 + (k % 2);
    px(Math.round(cx + Math.cos(a) * r), Math.round(y + Math.sin(a) * (r - 1)), 1, 1, FUR_DARK);
  }
  fillEllipse(ctx, cx, y + 3, 6, 3.5, FUR_LIGHT); // muzzle
  // Floppy ears sticking out sideways.
  px(cx - 12, y - 2, 3, 2, FUR); px(cx - 13, y - 3, 2, 1, FUR_DARK);
  px(cx + 10, y - 2, 3, 2, FUR); px(cx + 12, y - 3, 2, 1, FUR_DARK);

  // Sly half-lidded eyes under scheming brows.
  const ex = Math.round(look);
  const blink = Math.sin(t * 2.7) > 0.96;
  for (const s of [-1, 1]) {
    const x = cx + s * 4 - 1;
    px(x - 1, y - 4 + (s < 0 ? 0 : 1), 4, 1, FUR_DARK); // brows, one cocked
    if (blink) px(x, y - 1, 3, 1, 0x14182e);
    else { px(x, y - 2, 3, 2, 0xf4e04a); px(x + 1 + ex, y - 1, 1, 1, 0xc0392b); px(x, y - 2, 3, 1, FUR_DARK); }
  }
  // Wide crooked grin with a couple of teeth.
  px(cx - 5, y + 3, 10, 1, 0x3a1a10);
  px(cx - 6, y + 2, 1, 1, 0x3a1a10); px(cx + 5, y + 2, 1, 1, 0x3a1a10); px(cx + 6, y + 1, 1, 1, 0x3a1a10);
  px(cx - 2, y + 4, 1, 1, 0xf5f1e8); px(cx + 2, y + 4, 1, 1, 0xf5f1e8);
  px(cx, y + 1, 2, 1, 0x3a1a10); // nose

  // The stolen Santa hat, flopping to one side, pom-pom bobbing.
  fillPoly(ctx, [{ x: cx - 8, y: y - 6 }, { x: cx + 8, y: y - 6 }, { x: cx + 12, y: y - 13 }, { x: cx + 2, y: y - 14 }], HAT);
  fillPoly(ctx, [{ x: cx + 8, y: y - 13 }, { x: cx + 12, y: y - 13 }, { x: cx + 16, y: y - 8 }], shade(HAT, 0.8));
  px(cx - 9, y - 7, 18, 3, TRIM);
  fillEllipse(ctx, cx + 16, y - 7 + Math.round(Math.sin(t * 6)), 2, 2, TRIM);

  // The pinched present, held up in one paw at the vent's edge.
  const gx = cx + 9, gy = y + 6;
  px(gx, gy, 8, 7, PALETTE.red);
  px(gx + 3, gy, 2, 7, PALETTE.gold); px(gx, gy + 3, 8, 1, PALETTE.gold);
  px(gx + 2, gy - 2, 2, 2, PALETTE.gold); px(gx + 5, gy - 2, 2, 2, PALETTE.gold);
  fillEllipse(ctx, gx, gy + 5, 2.5, 2, FUR); // paw
  ctx.restore();
}

export function createVent() {
  let next = 20 + Math.random() * 20; // seconds of play until the first peek
  let clock = 0, peekAt = null;

  // Where the current peek is: lid angle, how far out, which way it looks.
  function pose(t) {
    const p = clock - peekAt;
    const ramp = (a, len) => Math.max(0, Math.min(1, (p - a) / len));
    const lid = ramp(0, T.open) - ramp(PEEK_LEN - T.close, T.close);
    const sinkAt = T.open + T.rise + T.look;
    const rise = ramp(T.open, T.rise) - ramp(sinkAt, T.sink);
    const looking = p - T.open - T.rise;
    const look = looking < 0.5 || looking > T.look ? 0 : Math.sin(looking * 2.4) > 0 ? 1 : -1;
    return { lid, rise, look };
  }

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

    // Drawn with the floor: the closed grate, or the dark open hole.
    drawFloor(ctx, P) {
      const h = HALF;
      const hole = [P(VENT.x - h.x, VENT.y - h.y), P(VENT.x + h.x, VENT.y - h.y), P(VENT.x + h.x, VENT.y + h.y), P(VENT.x - h.x, VENT.y + h.y)];
      if (peekAt == null) drawLid(ctx, P, 0);
      else fillPoly(ctx, hole, 0x05040c);
    },

    // While peeking: the raised lid behind, the stowaway in front.
    drawable(P, t) {
      if (peekAt == null) return null;
      const { lid, rise, look } = pose(t);
      return {
        depth: P(VENT.x, VENT.y).y,
        draw: (ctx) => {
          drawLid(ctx, P, lid * LID_OPEN);
          if (rise > 0) drawStowaway(ctx, P, t, rise, look);
        },
      };
    },
  };
}
