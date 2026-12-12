// The crew as pixel-art sprites: goofy little aliens in crew uniforms and Santa hats
// (the state still calls them "astronauts"). Positions come from store.state; this only draws.
import { STATIONS } from '../shared/contract.js';
import { makeCanvas, outline, fillEllipse, ringEllipse, line, shade, hex, ISO } from './pixel.js';
import { PALETTE, BUNKS, consolePos } from './world.js';

// Per crew member (in state.astronauts order): skin, suit and chest/antenna light colors,
// matching the aliens in Cutscenes/intro.html (green, blue, purple, yellow-green).
const LOOKS = [
  { skin: 0x5ac85a, suit: 0xb8bcc8, light: 0xff5ac8 },
  { skin: 0x4ac8b8, suit: 0xc8b8d8, light: 0xffd84a },
  { skin: 0xa58ae8, suit: 0xa8c8c0, light: 0x5af0ff },
  { skin: 0xc8d84a, suit: 0xc0c0c8, light: 0xff7a3a },
];
// Identity color per crew member (their skin); also used by the HUD and name tags.
export const CREW_COLORS = LOOKS.map((l) => l.skin);

const W = 20, H = 28;            // sprite body size (plus a 1px outline margin)
const ANCHOR = { x: 11, y: 28 }; // feet, in the padded canvas

// ---------- Sprite generation ----------

function drawAlien(ctx, { look, facing, side, pose, frame, dead, sleep }) {
  const skin = dead ? 0x8a8fa2 : look.skin;
  const skinDark = shade(skin, 0.7), skinLight = shade(skin, 1.35);
  const uni = dead ? 0x6a6f82 : look.suit;
  const px = (x, y, w, h, c) => { ctx.fillStyle = hex(c); ctx.fillRect(x + 1, y + 1, w, h); };
  const both = (x, y, w, h, c) => { px(x, y, w, h, c); px(W - x - w, y, w, h, c); }; // mirrored pair
  const ell = (cx, cy, rx, ry, c) => fillEllipse(ctx, cx + 1, cy + 1, rx, ry, c);

  const walk = pose === 'walk' ? (frame ? 1 : -1) : 0;
  const bob = pose === 'idle' && frame ? 1 : 0;

  // Legs and big flat feet.
  px(7, 22 - Math.max(0, walk), 2, 4, skin);
  px(11, 22 - Math.max(0, -walk), 2, 4, skin);
  px(6, 26 - Math.max(0, walk), 3, 1, skinDark);
  px(11, 26 - Math.max(0, -walk), 3, 1, skinDark);

  // Pear-shaped body in the uniform, with a belt and gold buckle.
  ell(10, 19 + bob, 4.5, 4.2, uni);
  ell(9, 18.5 + bob, 2.5, 2.5, shade(uni, 1.2));
  px(9, 17 + bob, 2, 2, dead ? 0x555a6e : look.light); // chest light
  px(5, 21 + bob, 10, 1, 0x2a2f45);
  px(9, 21 + bob, 2, 1, PALETTE.gold);

  // Arms: hanging, swinging while walking, raised and busy while working.
  if (pose === 'work') {
    const up = frame ? 1 : 0;
    px(4, 16 + bob, 1, 2, skin); px(15, 16 + bob, 1, 2, skin);
    px(5, 14 + up, 2, 2, skin); px(13, 15 - up, 2, 2, skin);
  } else {
    px(4, 17 + bob, 1, 3, skin); px(15, 17 + bob, 1, 3, skin);
    px(3, 20 + bob + walk, 2, 2, skin); px(15, 20 + bob - walk, 2, 2, skin);
  }
  px(9, 14 + bob, 2, 1, skin); // neck

  // The big bulb head, shaded, with a chin.
  const hy = bob;
  ell(10, 13 + hy, 4.5, 2.5, skinDark);
  ell(10, 9.5 + hy, 8, 6, skinDark);
  ell(9.5, 9 + hy, 7.2, 5.4, skin);
  ell(9.6, 12.6 + hy, 3.8, 2, skin);
  ell(6.5, 6.5 + hy, 2.2, 1.2, skinLight);

  if (facing === 'front') {
    const s = side; // shift the face towards the walking direction (3/4 view)
    if (dead) {
      for (const cx of [6 + s, 13 + s]) { // X eyes
        for (let i = -1; i <= 1; i++) { px(cx + i, 10 + hy + i, 1, 1, 0x0b0d14); px(cx + i, 10 + hy - i, 1, 1, 0x0b0d14); }
      }
    } else if (sleep) {
      // Closed eyes and a little round snoring mouth.
      px(4, 10 + hy, 4, 1, 0x0b0d14); px(12, 10 + hy, 4, 1, 0x0b0d14);
      px(5, 11 + hy, 2, 1, 0x0b0d14); px(13, 11 + hy, 2, 1, 0x0b0d14);
      px(9, 13 + hy, 2, 2, 0x1d3a1a);
    } else {
      // Huge slanted black eyes (outer corners up) with sparkles.
      ell(6.5 + s, 10.5 + hy, 2.6, 1.6, 0x0b0d14);
      ell(13.5 + s, 10.5 + hy, 2.6, 1.6, 0x0b0d14);
      px(4 + s, 9 + hy, 2, 1, 0x0b0d14); px(14 + s, 9 + hy, 2, 1, 0x0b0d14);
      px(7 + s, 10 + hy, 1, 1, 0xffffff); px(14 + s, 10 + hy, 1, 1, 0xffffff);
      // Little smile.
      px(8 + s, 13 + hy, 1, 1, 0x1d3a1a); px(11 + s, 13 + hy, 1, 1, 0x1d3a1a); px(9 + s, 14 + hy, 2, 1, 0x1d3a1a);
    }
  }

  // Antennae with glowing bobbles.
  const bobble = dead ? 0x555a6e : look.light;
  both(5, 4 + hy, 1, 1, skin); both(4, 3 + hy, 1, 1, skin); both(3, 2 + hy, 1, 1, skin);
  both(2, 0 + hy, 2, 2, bobble);

  // Santa hat, leaning right, pom-pom on the tip.
  px(6, 4 + hy, 8, 2, PALETTE.snow);
  px(7, 3 + hy, 6, 1, PALETTE.red);
  px(8, 2 + hy, 5, 1, PALETTE.red);
  px(9, 1 + hy, 4, 1, PALETTE.red);
  px(11, 0 + hy, 3, 1, shade(PALETTE.red, 0.75));
  px(13, 1 + hy, 1, 1, shade(PALETTE.red, 0.75));
  px(14, 0 + hy, 2, 2, PALETTE.snow);
}

const cache = new Map();
function sprite(opts) {
  const key = JSON.stringify(opts);
  let c = cache.get(key);
  if (c) return c;
  const { canvas, ctx } = makeCanvas(W + 2, H + 2);
  drawAlien(ctx, opts);
  outline(canvas);
  if (opts.lying) { // turn 90°: head to the left, lying on the back
    const r = makeCanvas(H + 2, W + 2);
    r.ctx.translate(0, W + 2);
    r.ctx.rotate(-Math.PI / 2);
    r.ctx.drawImage(canvas, 0, 0);
    c = r.canvas;
  } else c = canvas;
  if (opts.flip) {
    const f = makeCanvas(c.width, c.height);
    f.ctx.translate(c.width, 0);
    f.ctx.scale(-1, 1);
    f.ctx.drawImage(c, 0, 0);
    c = f.canvas;
  }
  cache.set(key, c);
  return c;
}

// ---------- Crew ----------

// Screen direction of a plan vector.
const screenDir = (dx, dy) => ({ x: (dx + dy) * ISO.half, y: (dy - dx) * ISO.quarter });

export function createCrew() {
  const boxes = new Map(); // astronaut id -> screen box (native px) from the last frame
  const anchors = new Map(); // astronaut id -> { x, y, lying } feet position for name tags

  // Within 5 cm of the spot counts as arrived (the sim may still be closing the last bit).
  const atSpot = (b, spot) => Math.hypot(spot.x - b.x, spot.y - b.y) <= 0.05;

  function describe(a, i, state) {
    const dead = a.health <= 0;
    const spot = STATIONS[a.task];
    const dest = spot ?? a.target; // a task's station, or a free 'moveTo' spot
    const walking = !dead && !!dest && !atSpot(a, dest);
    const resting = !dead && a.task === 'rest' && !walking;
    const working = !dead && !!spot && !walking && !resting;

    // Where to draw: sim position, nudged apart at shared stations, or on a bunk.
    let pos = { x: a.x, y: a.y, z: 0 };
    if (resting) {
      const resters = state.astronauts.filter((b) => b.task === 'rest' && b.health > 0 && atSpot(b, spot));
      pos = BUNKS[resters.indexOf(a) % BUNKS.length];
    } else if (working) {
      const sharing = state.astronauts.filter((b) => b.task === a.task && b.health > 0 && atSpot(b, spot));
      const k = sharing.indexOf(a) - (sharing.length - 1) / 2;
      const c = consolePos(a.task);
      const along = Math.abs(c.x - spot.x) > 0.1 ? { x: 0, y: 1 } : { x: 1, y: 0 }; // sideways to the console
      pos = { x: a.x + along.x * k * 1.1, y: a.y + along.y * k * 1.1, z: 0 };
    }

    // Which way the sprite faces.
    let dir = { x: 0, y: 1 };
    if (walking) dir = screenDir(dest.x - a.x, dest.y - a.y);
    else if (working) { const c = consolePos(a.task); dir = screenDir(c.x - spot.x, c.y - spot.y); }
    const facing = dir.y >= 0 ? 'front' : 'back';
    const side = Math.abs(dir.x) < 0.5 ? 0 : dir.x > 0 ? 1 : -1;

    return { dead, dest, walking, resting, working, pos, facing, side, lying: dead || resting };
  }

  return {
    anchors,

    // Depth-sorted drawables for this frame, plus floor markers drawn underneath everything.
    drawables(P, t, state) {
      const list = [];
      const floor = [];
      boxes.clear();
      anchors.clear();
      state.astronauts.forEach((a, i) => {
        const look = LOOKS[i % LOOKS.length];
        const suit = look.skin; // identity color for floor markers
        const d = describe(a, i, state);
        const feet = P(d.pos.x, d.pos.y, d.pos.z);
        const selected = state.selectedId === a.id;

        // Floor: identity-colored shadow, selection ring, dashed path while walking.
        floor.push((ctx) => {
          if (d.walking) {
            const s = P(d.dest.x, d.dest.y);
            line(ctx, feet.x, feet.y, s.x, s.y, shade(suit, 1.1), [3, 3], Math.floor(-t * 12));
          }
          if (!d.resting) {
            ctx.globalAlpha = 0.45;
            fillEllipse(ctx, feet.x, feet.y, d.lying ? 12 : 7, d.lying ? 4 : 3, suit);
            ctx.globalAlpha = 1;
          }
          if (selected) {
            const g = 1 + Math.round((Math.sin(t * 6) + 1) / 2);
            ringEllipse(ctx, feet.x, feet.y, 10 + g, 5 + g / 2, PALETTE.gold);
          }
        });

        const pose = d.walking ? 'walk' : d.working ? 'work' : 'idle';
        const rate = pose === 'walk' ? 8 : pose === 'work' ? 6 : 1.5;
        const frame = d.lying ? 0 : Math.floor(t * rate + i * 0.37) % 2;
        const opts = { look, facing: d.lying ? 'front' : d.facing, side: d.lying ? 0 : d.side, pose: d.lying ? 'idle' : pose, frame, dead: d.dead, lying: d.lying, sleep: d.resting };
        const img = sprite(opts);

        // Lying sprites are centred on the spot (on top of the bunk when resting); standing ones stand on it.
        const x = Math.round(feet.x - (d.lying ? img.width / 2 : ANCHOR.x));
        const y = Math.round(feet.y - (d.resting ? img.height / 2 + 1 : d.lying ? img.height - 4 : ANCHOR.y));
        const glow = selected && Math.sin(t * 8) > 0;
        boxes.set(a.id, { x, y, w: img.width, h: img.height, depth: feet.y });
        anchors.set(a.id, { x: feet.x, y: y - 2, lying: d.lying });
        list.push({
          depth: feet.y + (d.resting ? 0.5 : 0),
          draw: (ctx) => {
            ctx.drawImage(img, x, y);
            if (d.resting) { // Zzz drifting up from the sleeper
              ctx.fillStyle = hex(PALETTE.snow);
              for (let k = 0; k < 2; k++) {
                const f = (t * 0.5 + k / 2 + i * 0.3) % 1;
                const zx = x + 4 + Math.round(f * 6), zy = y - Math.round(f * 12);
                ctx.globalAlpha = 1 - f;
                ctx.fillRect(zx, zy, 4, 1); ctx.fillRect(zx + 2, zy + 1, 1, 1); ctx.fillRect(zx + 1, zy + 2, 1, 1); ctx.fillRect(zx, zy + 3, 4, 1);
              }
              ctx.globalAlpha = 1;
            }
            if (glow) { // selected: a gold sparkle above the hat
              ctx.fillStyle = hex(PALETTE.gold);
              ctx.fillRect(x + img.width / 2 - 1, y - 3, 1, 1);
            }
            if (d.working) { // work sparks at the console
              const c = consolePos(a.task);
              const s = P(c.x, c.y, 1.2);
              if (Math.sin(t * 20 + i) > 0.3) { ctx.fillStyle = hex(PALETTE.gold); ctx.fillRect(Math.round(s.x + Math.sin(t * 9 + i) * 4), Math.round(s.y), 1, 1); }
            }
          },
        });
      });
      return { list, floor };
    },

    // Astronaut id under a native-pixel point (front-most wins), or null.
    hit(px, py) {
      let best = null;
      for (const [id, b] of boxes) {
        if (px >= b.x - 2 && px < b.x + b.w + 2 && py >= b.y - 2 && py < b.y + b.h + 2 && (!best || b.depth > best.depth)) best = { id, depth: b.depth };
      }
      return best?.id ?? null;
    },
  };
}
