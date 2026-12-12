// Static world, seen from above: a long open-deck ship, task stations, festive decorations,
// starfield and the destination planet. Floor plan (x, y) from contract.js maps to world (x, z).
import * as THREE from 'three';
import { STATIONS } from '../shared/contract.js';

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
};

// Accent color per station (floor pad, console screen).
export const STATION_COLORS = {
  repairEngine: PALETTE.red,
  fixHeater: PALETTE.orange,
  makeO2: PALETTE.green,
  purifyWater: PALETTE.ice,
  cookFood: PALETTE.gold,
  rest: 0xb48cff,
};

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });
const glow = (color, intensity = 1.2) => mat(color, { emissive: color, emissiveIntensity: intensity });

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

// Plan coords -> world position on the deck.
export const toWorld = (p, y = 0) => new THREE.Vector3(p.x, y, p.y);

// Ship outline (plan coords), nose pointing +x. Symmetric in y.
const HULL = [[-18, -5.5], [-16, -7.5], [10, -7.5], [16, -5], [20, -1.5], [20, 1.5], [16, 5], [10, 7.5], [-16, 7.5], [-18, 5.5]];
const shapeFrom = (points, sx = 1, sy = 1) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * sx, y * sy)));

// Flat shapes are built in the XY plane; rotating -90° about x lays them on the deck.
// (That flips y to -z, which is fine because the hull is symmetric.)
function layFlat(m, y) {
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  return m;
}

function floorTiles() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = `#${PALETTE.floor.toString(16)}`;
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = `#${PALETTE.hullDark.toString(16)}`;
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.5, 0.5);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildHull() {
  const g = new THREE.Group();

  // Deck with floor tiles. ShapeGeometry UVs are plan coords, so the texture repeats every 2 m.
  g.add(layFlat(new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom(HULL)), mat(0xffffff, { map: floorTiles() })), 0));

  // Low outer wall: outline with the deck shape cut out, extruded upwards.
  const wall = shapeFrom(HULL, 1.035, 1.09);
  wall.holes.push(shapeFrom(HULL));
  g.add(layFlat(new THREE.Mesh(new THREE.ExtrudeGeometry(wall, { depth: 0.9, bevelEnabled: false }), mat(PALETTE.hull)), 0));

  // Engine nozzles at the rear and a cockpit window at the nose.
  for (const z of [-3.5, 3.5]) {
    const nozzle = mesh(new THREE.CylinderGeometry(1.6, 1.1, 2, 10), mat(PALETTE.hullDark), -19.5, 0.6, z);
    nozzle.rotation.z = Math.PI / 2;
    g.add(nozzle);
  }
  const windshield = layFlat(new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom([[17.5, -3.5], [20.4, -1.3], [20.4, 1.3], [17.5, 3.5]])), mat(PALETTE.ice, { emissive: PALETTE.ice, emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.2 })), 0.95);
  g.add(windshield);
  return g;
}

// Exhaust flames behind the nozzles; their size follows the engine resource.
function buildFlames() {
  return [-3.5, 3.5].map((z) => {
    const f = mesh(new THREE.ConeGeometry(0.9, 3, 8), glow(PALETTE.orange, 2), -22, 0.6, z);
    f.rotation.z = Math.PI / 2;
    return f;
  });
}

// Prop for each station. Built facing +z (towards the astronaut), centred on the console spot.
const PROPS = {
  repairEngine(g, color) {
    g.add(mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.4, 10), mat(PALETTE.hullDark), 0, 0.7, -0.4));
    g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.2, 10), glow(color, 0.8), 0, 1.1, -0.4));
    const ring = mesh(new THREE.TorusGeometry(1.0, 0.12, 6, 20), glow(PALETTE.orange, 1.5), 0, 1.6, -0.4);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    g.userData.spin = ring;
  },
  fixHeater(g, color) {
    g.add(mesh(new THREE.BoxGeometry(1.8, 1.3, 1.1), mat(0x5a3b2e), 0, 0.65, -0.2));
    g.add(mesh(new THREE.BoxGeometry(1.2, 0.5, 0.05), glow(color, 1.6), 0, 0.6, 0.36));
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 8), mat(PALETTE.hullDark), 0.5, 1.8, -0.4));
    g.userData.pulse = g.children[1];
  },
  makeO2(g, color) {
    for (const x of [-0.7, 0, 0.7]) g.add(mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.8, 10), mat(color), x, 0.9, -0.3));
    g.add(mesh(new THREE.BoxGeometry(2.2, 0.2, 0.9), mat(PALETTE.hullDark), 0, 0.1, -0.3));
  },
  purifyWater(g, color) {
    g.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.9, 14), mat(color, { transparent: true, opacity: 0.75 }), -0.3, 0.95, -0.3));
    g.add(mesh(new THREE.BoxGeometry(0.7, 1.0, 0.6), mat(PALETTE.hullDark), 0.9, 0.5, -0.1));
  },
  cookFood(g, color) {
    g.add(mesh(new THREE.BoxGeometry(2.4, 1.0, 0.9), mat(PALETTE.hullDark), 0, 0.5, -0.2));
    g.add(mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.35, 10), mat(PALETTE.snow), -0.5, 1.18, -0.2));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10), glow(color, 0.8), 0.5, 1.02, -0.2));
  },
  rest(g, color) {
    for (const x of [-0.8, 0.8]) {
      g.add(mesh(new THREE.BoxGeometry(1.2, 0.35, 2.4), mat(color), x, 0.18, -0.2));
      g.add(mesh(new THREE.BoxGeometry(0.9, 0.18, 0.5), mat(PALETTE.snow), x, 0.44, -1.1));
    }
  },
};

// Console sits 1.6 m behind the station spot, against the nearest hull wall.
function consoleOffset(spot) {
  if (Math.abs(spot.y) > 0.5) return new THREE.Vector3(0, 0, Math.sign(spot.y) * 1.6);
  return new THREE.Vector3(Math.sign(spot.x) * 1.8, 0, 0);
}

function buildStations() {
  const group = new THREE.Group();
  const stations = {}; // taskId -> { group, consolePos, facing }
  for (const [taskId, spot] of Object.entries(STATIONS)) {
    const color = STATION_COLORS[taskId];
    const pos = toWorld(spot);

    // Glowing floor pad where the astronaut stands.
    const pad = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.04, 24), mat(color, { emissive: color, emissiveIntensity: 0.2, transparent: true, opacity: 0.3 }), pos.x, 0.02, pos.z);
    group.add(pad);

    const prop = new THREE.Group();
    PROPS[taskId](prop, color);
    const offset = consoleOffset(spot);
    prop.position.copy(pos).add(offset);
    prop.scale.setScalar(1.3);
    prop.rotation.y = Math.atan2(-offset.x, -offset.z); // face the pad
    group.add(prop);

    pad.userData.taskId = taskId;
    prop.traverse((o) => { o.userData.taskId = taskId; });
    stations[taskId] = { group: prop, pad, consolePos: prop.position.clone(), facing: Math.atan2(offset.x, offset.z) };
  }
  return { group, stations };
}

function buildDecorations() {
  const g = new THREE.Group();

  // Christmas tree in the middle of the deck.
  const tree = new THREE.Group();
  tree.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 6), mat(0x6b4226), 0, 0.2, 0));
  [[1.0, 1.0, 0.8], [0.8, 0.9, 1.4], [0.55, 0.8, 1.95]].forEach(([r, h, y]) => tree.add(mesh(new THREE.ConeGeometry(r, h, 7), mat(PALETTE.green), 0, y, 0)));
  tree.add(mesh(new THREE.OctahedronGeometry(0.2), glow(PALETTE.gold, 2), 0, 2.5, 0));
  const ornaments = [];
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const y = 0.6 + (i / 12) * 1.4;
    const r = 0.9 - (i / 12) * 0.55;
    const o = mesh(new THREE.SphereGeometry(0.09, 6, 4), glow([PALETTE.red, PALETTE.gold, PALETTE.snow][i % 3], 1), Math.cos(a) * r, y, Math.sin(a) * r);
    tree.add(o);
    ornaments.push(o);
  }
  tree.position.set(2, 0, 0);
  g.add(tree);

  // Presents under the tree.
  [[1.1, 0.7, PALETTE.red], [2.9, 0.5, PALETTE.ice], [2.3, -0.9, PALETTE.gold]].forEach(([x, z, c]) => {
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), mat(c), x, 0.2, z));
  });

  // String lights along the top of the hull wall.
  const bulbs = [];
  const colors = [PALETTE.red, PALETTE.green, PALETTE.gold, PALETTE.ice];
  const outline = new THREE.CatmullRomCurve3(HULL.map(([x, y]) => new THREE.Vector3(x * 1.017, 1.0, y * 1.045)), true);
  for (let i = 0; i < 90; i++) {
    const b = mesh(new THREE.SphereGeometry(0.12, 6, 4), glow(colors[i % 4], 1.5));
    b.position.copy(outline.getPointAt(i / 90));
    g.add(b);
    bulbs.push(b);
  }
  return { group: g, bulbs, ornaments };
}

function buildStarfield() {
  const count = 3000;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const tints = [new THREE.Color(PALETTE.snow), new THREE.Color(PALETTE.gold), new THREE.Color(PALETTE.ice), new THREE.Color(0xffc2cc)];
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 60);
    pos.set([v.x, v.y, v.z], i * 3);
    const c = tints[Math.floor(Math.random() * tints.length)];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.4, vertexColors: true, sizeAttenuation: true }));
}

// The destination planet below the ship: grows as the ship gets closer to landing.
function buildPlanet() {
  const planet = new THREE.Group();
  planet.add(mesh(new THREE.IcosahedronGeometry(1, 2), mat(0x3b7dd8, { emissive: 0x112244, emissiveIntensity: 0.6 })));
  const cap = mesh(new THREE.IcosahedronGeometry(1.02, 2), mat(PALETTE.snow, { emissive: 0x333333 }));
  cap.scale.set(0.6, 0.4, 0.6);
  cap.position.z = -0.75;
  planet.add(cap);
  planet.position.set(52, -60, -8); // off to the right, far below the ship
  return planet;
}

export function buildWorld(scene) {
  scene.background = new THREE.Color(PALETTE.night);

  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x1a2040, 1.4));
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.2);
  sun.position.set(-10, 30, 12);
  scene.add(sun);
  const warm = new THREE.PointLight(0xffb070, 40, 16);
  warm.position.set(2, 5, 0);
  scene.add(warm);

  const stars = buildStarfield();
  const planet = buildPlanet();
  const flames = buildFlames();
  const { group: stationGroup, stations } = buildStations();
  const deco = buildDecorations();
  scene.add(stars, planet, buildHull(), stationGroup, deco.group, ...flames);

  return {
    stations,
    // Station meshes for click picking (each object has userData.taskId).
    pickables: [stationGroup],

    // Animate the world. t: seconds since start.
    update(t, state) {
      stars.rotation.x = t * 0.004;
      planet.scale.setScalar(5 + state.progress * 25);
      planet.rotation.y = t * 0.05;

      const thrust = 0.3 + (state.resources.engine / 100) * 0.9;
      flames.forEach((f, i) => f.scale.set(1, thrust * (0.9 + Math.sin(t * 25 + i) * 0.1), 1));

      stations.repairEngine.group.userData.spin.rotation.z = t * 2;
      stations.fixHeater.group.userData.pulse.material.emissiveIntensity = 0.3 + (state.resources.heat / 100) * 1.5 + Math.sin(t * 6) * 0.2;

      deco.bulbs.forEach((b, i) => { b.material.emissiveIntensity = 0.6 + Math.max(0, Math.sin(t * 3 + i * 1.7)) * 1.4; });
      deco.ornaments.forEach((o, i) => { o.material.emissiveIntensity = 0.5 + Math.max(0, Math.sin(t * 2 + i)) * 1.2; });
    },
  };
}
