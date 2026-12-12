// The ship and everything around it, drawn as isometric pixel art.
// Plan coordinates (x, y in meters) come from contract.js; `P` projects them to native pixels.
import { STATIONS } from '../shared/contract.js';
import { fillPoly, fillEllipse, ringEllipse, line, isoBox, isoCylinder, shade, hex, makeCanvas, ISO } from './pixel.js';

export const PALETTE = {
  night: 0x070b1f,
  hull: 0x2b3357,
  hullDark: 0x1a2040,
  floor: 0x3a3f5c,
  red: 0xd6455d,
  green: 0x3fa66b,
  gold: 0xf4c95d,
  snow: 0xf5f1e8,
  ice: 0x7fd3ff,
  orange: 0xff8a3d,
  outline: 0x14182e,
};

// Accent color per station (floor pad, glowing parts).
export const STATION_COLORS = {
  repairEngine: PALETTE.red,
  fixHeater: PALETTE.orange,
  makeO2: PALETTE.green,
  purifyWater: PALETTE.ice,
  cookFood: PALETTE.gold,
  rest: 0xb48cff,
};

// Ship outline (plan coords, counter-clockwise), nose pointing +x.
const HULL = [[-18, -5.5], [-16, -7.5], [10, -7.5], [16, -5], [20, -1.5], [20, 1.5], [16, 5], [10, 7.5], [-16, 7.5], [-18, 5.5]]
  .map(([x, y]) => ({ x, y }));
const WALL_H = 2.0;
const RAIL_H = 0.35;

// Edges whose outward normal points up the screen are "back" walls (tall, behind everything);
// the others face the camera and get a low rail so the crew stays visible.
const EDGES = HULL.map((a, i) => {
  const b = HULL[(i + 1) % HULL.length];
  const n = { x: b.y - a.y, y: -(b.x - a.x) };
  return { a, b, back: n.y - n.x <= 0 };
});

// Every console sits on the far side of its floor pad (up the screen), so an astronaut
// working there is never hidden behind it.
export function consolePos(taskId) {
  const s = STATIONS[taskId];
  return Math.abs(s.y) > 0.5 ? { x: s.x, y: s.y - 1.6 } : { x: s.x + 1.8, y: s.y };
}

// Clip a polygon to the (convex, counter-clockwise) hull: Sutherland-Hodgman.
function clipToHull(poly) {
  let out = poly;
  for (const { a, b } of EDGES) {
    const input = out;
    out = [];
    const inside = (p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= 0;
    const cross = (p, q) => {
      const d1 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      const d2 = (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x);
      const t = d1 / (d1 - d2);
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    };
    input.forEach((p, i) => {
      const q = input[(i + 1) % input.length];
      if (inside(q)) {
        if (!inside(p)) out.push(cross(p, q));
        out.push(q);
      } else if (inside(p)) out.push(cross(p, q));
    });
    if (!out.length) break;
  }
  return out;
}

// Points every `step` meters along an edge.
function along(a, b, step) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(1, Math.round(len / step));
  return Array.from({ length: n }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));
}

// ---------- Static layer: hull, floor, pads, back walls (redrawn only on resize) ----------

function drawStatic(ctx, P) {
  const poly = (pts, z, color) => fillPoly(ctx, pts.map((p) => P(p.x, p.y, z)), color);

  // Hull skin below the deck on the camera side, with a candy-cane stripe.
  for (const { a, b, back } of EDGES) {
    if (back) continue;
    const face = (z0, z1, c) => fillPoly(ctx, [P(a.x, a.y, z0), P(b.x, b.y, z0), P(b.x, b.y, z1), P(a.x, a.y, z1)], c);
    const dark = a.x === b.x; // the rear edge faces another way: shade it differently
    face(-1.6, 0, dark ? shade(PALETTE.hull, 0.65) : PALETTE.hull);
    face(-0.75, -0.55, dark ? shade(PALETTE.red, 0.7) : PALETTE.red);
    face(-0.55, -0.45, PALETTE.snow);
  }

  // Deck: 2 m checkered tiles with thin grout lines, clipped to the hull.
  poly(HULL, 0, 0x262b45);
  for (let x = -18; x < 20; x += 2) {
    for (let y = -8; y < 8; y += 2) {
      const g = 0.12;
      const tile = clipToHull([{ x: x + g, y: y + g }, { x: x + 2 - g, y: y + g }, { x: x + 2 - g, y: y + 2 - g }, { x: x + g, y: y + 2 - g }]);
      if (tile.length > 2) poly(tile, 0, ((x + y) / 2) % 2 ? PALETTE.floor : shade(PALETTE.floor, 0.9));
    }
  }
  // A red carpet down the middle, for the festive mood.
  poly(clipToHull([{ x: -11, y: -0.7 }, { x: 12, y: -0.7 }, { x: 12, y: 0.7 }, { x: -11, y: 0.7 }]), 0, shade(PALETTE.red, 0.55));
  poly(clipToHull([{ x: -11, y: -0.5 }, { x: 12, y: -0.5 }, { x: 12, y: 0.5 }, { x: -11, y: 0.5 }]), 0, shade(PALETTE.red, 0.7));

  // Glowing floor pads where astronauts stand.
  for (const [taskId, s] of Object.entries(STATIONS)) {
    const c = P(s.x, s.y);
    const rx = 1.25 * ISO.half * Math.SQRT2, ry = 1.25 * ISO.quarter * Math.SQRT2;
    ctx.globalAlpha = 0.3;
    fillEllipse(ctx, c.x, c.y, rx, ry, STATION_COLORS[taskId]);
    ctx.globalAlpha = 1;
    ringEllipse(ctx, c.x, c.y, rx, ry, shade(STATION_COLORS[taskId], 0.85));
  }

  // Back walls, far ones first, with a light top edge.
  const backs = EDGES.filter((e) => e.back).sort((e, f) => Math.max(P(e.a.x, e.a.y).y, P(e.b.x, e.b.y).y) - Math.max(P(f.a.x, f.a.y).y, P(f.b.x, f.b.y).y));
  for (const { a, b } of backs) {
    const steep = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
    const color = steep ? shade(PALETTE.hull, 1.15) : PALETTE.hull;
    fillPoly(ctx, [P(a.x, a.y, 0), P(b.x, b.y, 0), P(b.x, b.y, WALL_H), P(a.x, a.y, WALL_H)], color);
    fillPoly(ctx, [P(a.x, a.y, 0), P(b.x, b.y, 0), P(b.x, b.y, 0.25), P(a.x, a.y, 0.25)], shade(color, 0.7)); // skirting
    const ta = P(a.x, a.y, WALL_H), tb = P(b.x, b.y, WALL_H);
    line(ctx, ta.x, ta.y, tb.x, tb.y, shade(color, 1.5));
  }

  // Portholes on the long back wall, and the cockpit glass at the nose.
  const wallY = -7.5;
  for (const x of [-13.5, -3.8, 0.8, 8.2]) {
    fillPoly(ctx, [P(x, wallY, 0.75), P(x + 2.2, wallY, 0.75), P(x + 2.2, wallY, 1.75), P(x, wallY, 1.75)], shade(PALETTE.hull, 1.5));
    fillPoly(ctx, [P(x + 0.2, wallY, 0.87), P(x + 2.0, wallY, 0.87), P(x + 2.0, wallY, 1.63), P(x + 0.2, wallY, 1.63)], 0x0b1440);
    const s1 = P(x + 0.6, wallY, 1.4), s2 = P(x + 1.5, wallY, 1.1);
    ctx.fillStyle = hex(PALETTE.snow);
    ctx.fillRect(Math.round(s1.x), Math.round(s1.y), 1, 1);
    ctx.fillStyle = hex(PALETTE.gold);
    ctx.fillRect(Math.round(s2.x), Math.round(s2.y), 1, 1);
  }
  for (const [a, b] of [[HULL[3], HULL[4]], [HULL[4], HULL[5]]]) {
    const lerp = (t, z) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, z);
    fillPoly(ctx, [lerp(0.1, 0.6), lerp(0.9, 0.6), lerp(0.9, 1.8), lerp(0.1, 1.8)], shade(PALETTE.ice, 0.55));
    const h0 = lerp(0.3, 0.8), h1 = lerp(0.45, 1.6);
    line(ctx, h0.x, h0.y, h1.x, h1.y, shade(PALETTE.ice, 1.3));
  }

  // Wires for the string lights on the back walls.
  for (const { a, b } of backs) {
    const p = P(a.x, a.y, WALL_H - 0.1), q = P(b.x, b.y, WALL_H - 0.1);
    line(ctx, p.x, p.y, q.x, q.y, 0x1f4d33);
  }
}

// ---------- Props (drawn every frame, depth-sorted with the crew) ----------

const PROPS = {
  repairEngine(ctx, P, c, t, state) {
    isoBox(ctx, P, c.x - 1.3, c.y - 1.3, c.x + 1.3, c.y + 1.3, 0, 0.45, shade(PALETTE.hull, 1.2));
    isoCylinder(ctx, P, c.x, c.y, 1.0, 0.45, 1.3, shade(PALETTE.hull, 1.5));
    const level = state.resources.engine / 100;
    const core = shade(PALETTE.red, 0.6 + level * 0.6 + Math.sin(t * 6) * 0.08);
    isoCylinder(ctx, P, c.x, c.y, 0.5, 1.3, 2.8, core, shade(PALETTE.orange, 0.8 + level * 0.5));
    // Spinning ring with an orbiting spark.
    const r = P(c.x, c.y, 1.9);
    const rx = 1.05 * ISO.half * Math.SQRT2, ry = 1.05 * ISO.quarter * Math.SQRT2;
    ringEllipse(ctx, r.x, r.y, rx, ry, PALETTE.gold);
    const a = t * (1 + level * 3);
    ctx.fillStyle = hex(PALETTE.snow);
    ctx.fillRect(Math.round(r.x + Math.cos(a) * rx) - 1, Math.round(r.y + Math.sin(a) * ry) - 1, 2, 2);
  },
  fixHeater(ctx, P, c, t, state) {
    const brown = 0x5a3b2e;
    isoBox(ctx, P, c.x - 1, c.y - 0.6, c.x + 1, c.y + 0.6, 0, 1.4, brown);
    // Glowing grille on the front face, brighter when the ship is warm.
    const heat = state.resources.heat / 100;
    for (let z = 0.3; z < 1.15; z += 0.22) {
      const p = P(c.x - 0.75, c.y + 0.6, z), q = P(c.x + 0.75, c.y + 0.6, z);
      line(ctx, p.x, p.y, q.x, q.y, shade(PALETTE.orange, 0.4 + heat * 0.7 + Math.sin(t * 5 + z * 9) * 0.1));
    }
    isoCylinder(ctx, P, c.x + 0.55, c.y - 0.2, 0.22, 1.4, 2.4, PALETTE.hullDark);
  },
  makeO2(ctx, P, c) {
    isoBox(ctx, P, c.x - 1.3, c.y - 0.5, c.x + 1.3, c.y + 0.5, 0, 0.2, PALETTE.hullDark);
    for (const dx of [0.8, 0, -0.8]) {
      isoCylinder(ctx, P, c.x + dx, c.y, 0.36, 0.2, 1.9, PALETTE.green);
      isoCylinder(ctx, P, c.x + dx, c.y, 0.12, 1.9, 2.1, PALETTE.snow);
    }
  },
  purifyWater(ctx, P, c, t) {
    isoBox(ctx, P, c.x + 0.6, c.y - 0.4, c.x + 1.3, c.y + 0.3, 0, 1.0, PALETTE.hullDark);
    isoCylinder(ctx, P, c.x - 0.3, c.y, 0.85, 0, 2.0, 0x4aa3d9, shade(PALETTE.ice, 1.2));
    // Bubbles rising through the tank.
    ctx.fillStyle = hex(PALETTE.snow);
    for (let i = 0; i < 4; i++) {
      const z = ((t * 0.6 + i * 0.27) % 1) * 1.8 + 0.1;
      const b = P(c.x - 0.3 + Math.sin(i * 2.1) * 0.4, c.y + 0.5, z);
      ctx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1);
    }
  },
  cookFood(ctx, P, c, t, state) {
    isoBox(ctx, P, c.x - 1.2, c.y - 0.45, c.x + 1.2, c.y + 0.45, 0, 1.0, PALETTE.hullDark, { top: shade(PALETTE.snow, 0.75) });
    const burner = P(c.x + 0.55, c.y, 1.0);
    fillEllipse(ctx, burner.x, burner.y, 3, 1.5, PALETTE.gold);
    isoCylinder(ctx, P, c.x - 0.5, c.y, 0.3, 1.0, 1.4, PALETTE.snow, shade(PALETTE.snow, 0.8));
    // Steam while someone is cooking.
    if (state.astronauts.some((a) => a.task === 'cookFood' && a.taskProgress > 0)) {
      ctx.fillStyle = hex(PALETTE.snow);
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.8 + i / 3) % 1;
        const s = P(c.x - 0.5, c.y, 1.5 + k * 1.2);
        ctx.globalAlpha = 1 - k;
        ctx.fillRect(Math.round(s.x + Math.sin(k * 6 + i) * 2), Math.round(s.y), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  },
  rest(ctx, P, c) {
    for (const dy of BUNK_OFFSETS) { // pillow at the -x end, where a lying alien's head goes
      isoBox(ctx, P, c.x - 1.3, c.y + dy - 0.8, c.x + 1.3, c.y + dy + 0.8, 0, 0.4, STATION_COLORS.rest);
      isoBox(ctx, P, c.x - 1.2, c.y + dy - 0.6, c.x - 0.6, c.y + dy + 0.6, 0.4, 0.55, PALETTE.snow);
    }
  },
};

// Bunk positions for resting astronauts (plan coords, height 0.4).
const BUNK_OFFSETS = [-1.0, 1.0];
export const BUNKS = BUNK_OFFSETS.map((dy) => ({ x: consolePos('rest').x, y: consolePos('rest').y + dy, z: 0.4 }));

const TREE = { x: -8, y: 3.4 };

function drawTree(ctx, P, t) {
  const b = P(TREE.x, TREE.y);
  const x = Math.round(b.x), y = Math.round(b.y);
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(x - 1, y - 4, 3, 4);
  const tiers = [[-4, 10, 9], [-10, 8, 8], [-15, 5, 8]]; // [bottom offset, half width, height]
  for (const [dy, hw, h] of tiers) {
    const tri = (grow, color) => fillPoly(ctx, [{ x: x + 0.5, y: y + dy - h - grow }, { x: x + 0.5 + hw + grow, y: y + dy + grow }, { x: x + 0.5 - hw - grow, y: y + dy + grow }], color);
    tri(1, PALETTE.outline);
    tri(0, PALETTE.green);
    fillPoly(ctx, [{ x: x + 0.5, y: y + dy - h }, { x: x + 0.5 + hw, y: y + dy }, { x: x + 0.5 + hw * 0.3, y: y + dy }], shade(PALETTE.green, 0.75));
    ctx.fillStyle = hex(PALETTE.snow);
    ctx.fillRect(x - hw + 1, y + dy - 1, 2, 1);
    ctx.fillRect(x + hw - 2, y + dy - 1, 2, 1);
  }
  // Blinking ornaments and a twinkling star.
  const baubles = [[-5, -6], [4, -7], [-2, -10], [6, -5], [-6, -12], [3, -13], [-1, -16], [2, -19], [-3, -20]];
  const colors = [PALETTE.red, PALETTE.gold, PALETTE.ice, PALETTE.snow];
  baubles.forEach(([dx, dy], i) => {
    const on = Math.sin(t * 2.5 + i * 1.9) > -0.3;
    ctx.fillStyle = on ? hex(colors[i % 4]) : shade(colors[i % 4], 0.45);
    ctx.fillRect(x + dx, y + dy, 1, 1);
  });
  const sy = y - 24;
  ctx.fillStyle = hex(PALETTE.gold);
  ctx.fillRect(x - 1, sy, 3, 1);
  ctx.fillRect(x, sy - 1, 1, 3);
  if (Math.sin(t * 3) > 0) {
    ctx.fillStyle = shade(PALETTE.gold, 1.5);
    ctx.fillRect(x - 2, sy, 1, 1); ctx.fillRect(x + 2, sy, 1, 1);
    ctx.fillRect(x, sy - 2, 1, 1); ctx.fillRect(x, sy + 2, 1, 1);
  }
}

const PRESENTS = [[-9.1, 4.2, PALETTE.red], [-7.0, 4.4, PALETTE.ice], [-7.4, 2.5, PALETTE.gold]];

function drawPresent(ctx, P, [x, y, color]) {
  const s = 0.3;
  isoBox(ctx, P, x - s, y - s, x + s, y + s, 0, 0.5, color);
  const r1 = P(x - s, y, 0.5), r2 = P(x + s, y, 0.5), r3 = P(x, y - s, 0.5), r4 = P(x, y + s, 0.5);
  line(ctx, r1.x, r1.y, r2.x, r2.y, PALETTE.snow);
  line(ctx, r3.x, r3.y, r4.x, r4.y, PALETTE.snow);
  const bow = P(x, y, 0.5);
  ctx.fillStyle = hex(PALETTE.snow);
  ctx.fillRect(Math.round(bow.x) - 1, Math.round(bow.y) - 1, 3, 1);
}

// ---------- Space: stars and the destination planet ----------

function makeStars(n) {
  const tints = [PALETTE.snow, PALETTE.snow, PALETTE.gold, PALETTE.ice, 0xffc2cc];
  return Array.from({ length: n }, () => ({
    x: Math.random(), y: Math.random(),
    speed: 0.3 + Math.random(),
    color: hex(tints[Math.floor(Math.random() * tints.length)]),
    big: Math.random() < 0.08,
    phase: Math.random() * 10,
  }));
}

// Pixel planet with ordered-dither shading, cached per radius.
const planetCache = new Map();
function planetSprite(r) {
  if (planetCache.has(r)) return planetCache.get(r);
  const size = r * 2 + 2;
  const { canvas, ctx } = makeCanvas(size, size);
  const bayer = [[0, 2], [3, 1]];
  const land = (x, y) => Math.sin(x * 3.1 + Math.sin(y * 2.3)) + Math.sin(y * 4.7 - x * 1.3) > 0.9;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - size / 2) / r, ny = (y + 0.5 - size / 2) / r;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d);
      const light = nx * -0.5 + ny * -0.55 + nz * 0.67; // lit from the top-left
      const lv = light * 4 + bayer[y % 2][x % 2] / 4;
      const isLand = land(nx * 2, ny * 2);
      const isCap = ny < -0.72 + Math.sin(nx * 9) * 0.05;
      const base = isCap ? PALETTE.snow : isLand ? PALETTE.green : 0x3b7dd8;
      ctx.fillStyle = lv > 2.6 ? shade(base, 1.25) : lv > 1.2 ? hex(base) : lv > 0.3 ? shade(base, 0.65) : shade(base, 0.38);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  planetCache.set(r, canvas);
  return canvas;
}

// ---------- Public ----------

export function createWorld() {
  const stars = makeStars(260);
  const lights = [];
  for (const { a, b, back } of EDGES) for (const p of along(a, b, 1.3)) lights.push({ ...p, z: back ? WALL_H - 0.1 : RAIL_H + 0.05, back });
  const lightColors = [PALETTE.red, PALETTE.green, PALETTE.gold, PALETTE.ice];

  function drawLights(ctx, P, t, back) {
    lights.forEach((l, i) => {
      if (l.back !== back) return;
      const p = P(l.x, l.y, l.z);
      const c = lightColors[i % 4];
      const on = Math.sin(t * 3 + i * 1.7) > 0;
      ctx.fillStyle = on ? shade(c, 1.2) : shade(c, 0.5);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), on ? 2 : 1, on ? 2 : 1);
    });
  }

  return {
    drawStatic,

    drawSpace(ctx, w, h, t, state) {
      ctx.fillStyle = hex(PALETTE.night);
      ctx.fillRect(0, 0, w, h);
      // Stars drift down-left: the ship flies up-right, towards the planet.
      for (const s of stars) {
        const x = Math.floor((((s.x * w - t * 6 * s.speed) % w) + w) % w);
        const y = Math.floor((s.y * h + t * 3 * s.speed) % h);
        const twinkle = Math.sin(t * 2 + s.phase) > 0.6;
        ctx.fillStyle = s.color;
        ctx.globalAlpha = twinkle ? 1 : 0.55;
        ctx.fillRect(x, y, 1, 1);
        if (s.big) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
      }
      ctx.globalAlpha = 1;
      const r = Math.round(10 + state.progress * 55);
      const img = planetSprite(r);
      ctx.drawImage(img, Math.round(w * 0.86 - r), Math.round(h * 0.2 - r));
    },

    drawBack(ctx, P, t) {
      drawLights(ctx, P, t, true);
    },

    // Props as depth-sorted drawables: { depth, draw(ctx) }.
    drawables(P, t, state) {
      const list = Object.keys(STATIONS).map((taskId) => {
        const c = consolePos(taskId);
        return { depth: P(c.x, c.y).y, draw: (ctx) => PROPS[taskId](ctx, P, c, t, state) };
      });
      list.push({ depth: P(TREE.x, TREE.y).y, draw: (ctx) => drawTree(ctx, P, t) });
      for (const p of PRESENTS) list.push({ depth: P(p[0], p[1]).y, draw: (ctx) => drawPresent(ctx, P, p) });
      return list;
    },

    // Things in front of the crew: low rails, their lights, engine nozzles and flames.
    drawFront(ctx, P, t, state) {
      for (const { a, b, back } of EDGES) {
        if (back) continue;
        fillPoly(ctx, [P(a.x, a.y, 0), P(b.x, b.y, 0), P(b.x, b.y, RAIL_H), P(a.x, a.y, RAIL_H)], shade(PALETTE.hull, a.x === b.x ? 0.75 : 1.1));
        const p = P(a.x, a.y, RAIL_H), q = P(b.x, b.y, RAIL_H);
        line(ctx, p.x, p.y, q.x, q.y, shade(PALETTE.hull, 1.6));
      }
      drawLights(ctx, P, t, false);

      const thrust = 0.3 + (state.resources.engine / 100) * 0.9;
      for (const y of [-3.5, 3.5]) {
        isoBox(ctx, P, -20, y - 1.1, -18, y + 1.1, -1.1, 0.9, PALETTE.hullDark);
        fillPoly(ctx, [P(-20, y - 0.75, -0.8), P(-20, y + 0.75, -0.8), P(-20, y + 0.75, 0.6), P(-20, y - 0.75, 0.6)], 0x0a0d1c);
        // Flame: blobs shrinking away from the nozzle, flickering.
        const n = Math.round(4 + thrust * 6);
        for (let k = n; k >= 0; k--) {
          const f = k / n;
          const c = P(-20.3 - k * 0.45 * thrust * 1.6, y, -0.1);
          const rad = (1 - f * 0.75) * 5 * (0.9 + Math.random() * 0.2);
          fillEllipse(ctx, c.x, c.y, rad, rad * 0.8, f > 0.66 ? PALETTE.red : f > 0.33 ? PALETTE.orange : PALETTE.gold);
        }
        const core = P(-20.3, y, -0.1);
        fillEllipse(ctx, core.x, core.y, 2.5, 2, PALETTE.snow);
      }
    },

    // Which station (task id) is near a plan point, if any.
    stationAt(p) {
      for (const taskId of Object.keys(STATIONS)) {
        const s = STATIONS[taskId], c = consolePos(taskId);
        if (Math.hypot(p.x - s.x, p.y - s.y) < 1.4 || Math.hypot(p.x - c.x, p.y - c.y) < 1.4) return taskId;
      }
      return null;
    },
  };
}
