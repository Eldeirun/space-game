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

// ---------- Earth ----------
// A small equirectangular map (2.5 degrees per cell) built from coarse continent outlines,
// wrapped onto a tilted, slowly turning sphere with dithered day/night shading.

const CONTINENTS = [
  // North America
  [[-168, 66], [-160, 71], [-140, 70], [-125, 70], [-95, 72], [-80, 73], [-62, 60], [-56, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-82, 27], [-84, 30], [-90, 29], [-97, 27], [-97, 21], [-92, 18], [-87, 21], [-88, 15], [-83, 10], [-78, 8], [-86, 12], [-92, 15], [-105, 20], [-110, 24], [-115, 30], [-117, 33], [-124, 40], [-124, 48], [-130, 55], [-140, 60], [-152, 58], [-165, 60]],
  // Greenland
  [[-55, 60], [-44, 60], [-20, 70], [-18, 80], [-40, 83], [-65, 80], [-72, 77], [-58, 70]],
  // South America
  [[-80, 8], [-72, 12], [-62, 10], [-50, 0], [-35, -6], [-39, -14], [-41, -22], [-48, -26], [-53, -34], [-58, -38], [-65, -41], [-66, -48], [-69, -52], [-74, -53], [-73, -42], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0], [-78, 7]],
  // Eurasia
  [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [0, 50], [5, 53], [8, 57], [5, 62], [15, 69], [28, 71], [40, 67], [60, 69], [70, 73], [80, 73], [100, 77], [115, 74], [140, 72], [160, 70], [180, 68], [180, 65], [170, 60], [160, 55], [155, 50], [140, 46], [135, 35], [127, 35], [122, 30], [120, 22], [108, 20], [108, 12], [104, 9], [100, 13], [98, 8], [103, 1], [98, 16], [92, 22], [88, 22], [80, 15], [77, 8], [73, 20], [67, 25], [57, 25], [56, 26], [48, 30], [36, 35], [30, 36], [27, 41], [22, 37], [20, 40], [15, 38], [12, 44], [8, 44], [3, 42], [-5, 36]],
  // Arabia
  [[35, 30], [48, 30], [56, 24], [60, 22], [52, 16], [44, 12], [38, 20], [34, 28]],
  // Africa
  [[-17, 21], [-16, 28], [-9, 32], [-6, 36], [10, 37], [11, 33], [20, 31], [32, 31], [34, 28], [43, 12], [51, 12], [51, 2], [40, -5], [40, -15], [35, -24], [32, -29], [27, -34], [19, -35], [17, -29], [12, -18], [13, -7], [9, -1], [9, 4], [5, 6], [-4, 5], [-8, 4], [-13, 8], [-17, 14]],
  // Madagascar, Australia, Indonesia, Japan, Britain, New Zealand
  [[44, -25], [48, -25], [50, -15], [49, -12], [44, -17]],
  [[113, -22], [114, -34], [123, -34], [131, -31], [138, -35], [146, -39], [150, -37], [153, -28], [153, -25], [146, -19], [142, -11], [136, -12], [130, -12], [125, -15], [122, -18]],
  [[95, 5], [105, -6], [115, -8], [125, -8], [120, 0], [118, 5], [110, 2], [100, 3]],
  [[130, 31], [135, 34], [141, 36], [142, 43], [140, 42], [136, 36]],
  [[-6, 50], [1, 51], [0, 53], [-2, 56], [-5, 58], [-6, 55], [-4, 53]],
  [[166, -46], [172, -41], [175, -37], [178, -38], [174, -42], [169, -47]],
];

const EARTH = {
  deep: [22, 58, 128], shallow: [44, 108, 182], grass: [70, 138, 62], jungle: [36, 100, 48],
  desert: [206, 176, 116], tundra: [118, 128, 98], ice: [236, 242, 248], cloud: [246, 248, 252],
  rim: [126, 196, 255], city: [255, 214, 120],
};
const MAP_W = 144, MAP_H = 72;

function inPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

let earthMap = null; // { surface: color per cell, cloud: 0/1 per cell, city: 0/1 per cell }
function buildEarthMap() {
  const surface = new Array(MAP_W * MAP_H), cloud = new Uint8Array(MAP_W * MAP_H), city = new Uint8Array(MAP_W * MAP_H);
  const land = new Uint8Array(MAP_W * MAP_H);
  const lonOf = (i) => (i + 0.5) * (360 / MAP_W) - 180, latOf = (j) => 90 - (j + 0.5) * (180 / MAP_H);
  for (let j = 0; j < MAP_H; j++) for (let i = 0; i < MAP_W; i++) {
    const lon = lonOf(i), lat = latOf(j);
    land[j * MAP_W + i] = lat < -68 || CONTINENTS.some((poly) => inPoly(poly, lon, lat)) ? 1 : 0;
  }
  const isLand = (i, j) => land[Math.min(MAP_H - 1, Math.max(0, j)) * MAP_W + ((i + MAP_W) % MAP_W)];
  for (let j = 0; j < MAP_H; j++) for (let i = 0; i < MAP_W; i++) {
    const k = j * MAP_W + i, lon = lonOf(i), lat = latOf(j), al = Math.abs(lat), n = noise(i, j);
    if (land[k]) {
      const desert = (al > 14 && al < 33 && !(lon > 95 && lon < 125) && !(lon > -100 && lon < -75)) || (lon > 55 && lon < 110 && lat > 36 && lat < 48);
      surface[k] = al > 66 || (lon < -15 && lon > -75 && lat > 60) ? EARTH.ice
        : al > 56 ? EARTH.tundra
        : desert && n > 0.05 ? EARTH.desert
        : al < 12 ? EARTH.jungle
        : EARTH.grass;
      city[k] = al < 60 && n > 0.86 ? 1 : 0;
    } else {
      const coast = isLand(i - 1, j) || isLand(i + 1, j) || isLand(i, j - 1) || isLand(i, j + 1);
      surface[k] = al > 74 ? EARTH.ice : coast ? EARTH.shallow : EARTH.deep;
    }
    // Clouds: seamless 3D swirls, thicker over the tropics and the stormy mid-latitudes.
    const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
    const x = Math.cos(la) * Math.cos(lo), y = Math.cos(la) * Math.sin(lo), z = Math.sin(la);
    const swirl = Math.sin(6 * x + 2 * Math.sin(5 * y)) * Math.sin(7 * y + 3 * z);
    const streak = Math.sin(26 * z + 3 * Math.sin(8 * x + 5 * y)); // long east-west streaks
    const band = al < 10 || (al > 40 && al < 62) ? 0.3 : 0;
    cloud[k] = swirl * 0.6 + streak * 0.5 + band + 0.25 * n > 0.95 ? 1 : 0;
  }
  return { surface, cloud, city };
}

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const LIGHT = (() => { const v = [-0.55, -0.5, 0.67], l = Math.hypot(...v); return v.map((c) => c / l); })();
const TILT = (23 * Math.PI) / 180;
const earthCanvas = new Map(); // radius -> { canvas, ctx, step }

// Earth of radius r, turned to `spin` radians. Redrawn only when the radius or the spin step changes.
function earthSprite(r, spin) {
  earthMap ??= buildEarthMap();
  const step = Math.floor(spin * 40);
  let e = earthCanvas.get(r);
  if (!e) { e = { ...makeCanvas(r * 2 + 4, r * 2 + 4), step: null }; earthCanvas.clear(); earthCanvas.set(r, e); }
  if (e.step === step) return e.canvas;
  e.step = step;
  const size = r * 2 + 4, c = size / 2, img = e.ctx.createImageData(size, size), px = img.data;
  const rot = step / 40, cos = Math.cos(TILT), sin = Math.sin(TILT);
  const put = (x, y, rgb, a = 255) => { const o = (y * size + x) * 4; px[o] = rgb[0]; px[o + 1] = rgb[1]; px[o + 2] = rgb[2]; px[o + 3] = a; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (x + 0.5 - c) / r, ny = (y + 0.5 - c) / r, d = nx * nx + ny * ny;
    const dither = BAYER[y & 3][x & 3] / 16;
    if (d > 1) {
      // One-pixel atmosphere halo on the lit side.
      if (d < (1 + 1.6 / r) ** 2 && nx * LIGHT[0] + ny * LIGHT[1] > -0.2) put(x, y, EARTH.rim, 150);
      continue;
    }
    const nz = Math.sqrt(1 - d);
    const lit = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    // Undo the axial tilt, then read latitude / longitude.
    const tx = nx * cos + ny * sin, ty = -nx * sin + ny * cos;
    const lat = Math.asin(Math.max(-1, Math.min(1, -ty)));
    const lon = Math.atan2(tx, nz);
    const u = (lo) => ((((lo / (2 * Math.PI) + 0.5) % 1) + 1) % 1) * MAP_W | 0;
    const v = Math.min(MAP_H - 1, Math.max(0, ((0.5 - lat / Math.PI) * MAP_H) | 0));
    const k = v * MAP_W + u(lon + rot), kc = v * MAP_W + u(lon + rot * 1.25 + 1);
    let rgb = earthMap.cloud[kc] ? EARTH.cloud : earthMap.surface[k];
    // Dithered light steps; the night side keeps a faint blue and the odd city light.
    const q = lit * 3 + dither;
    let f = q > 2.2 ? 1.12 : q > 1.1 ? 1 : q > 0.35 ? 0.7 : q > -0.1 ? 0.42 : 0.16;
    if (f === 0.16 && !earthMap.cloud[kc] && earthMap.city[k]) { rgb = EARTH.city; f = 0.9; }
    let out = rgb.map((ch) => Math.min(255, ch * f));
    // Atmosphere: the lit limb glows blue.
    if (d > 0.86 && lit > 0) out = out.map((ch, i) => ch * 0.55 + EARTH.rim[i] * 0.45);
    put(x, y, out);
  }
  e.ctx.putImageData(img, 0, 0);
  return e.canvas;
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
      const img = earthSprite(r, t * 0.05);
      ctx.drawImage(img, Math.round(w * 0.86 - img.width / 2), Math.round(h * 0.2 - img.height / 2));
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
