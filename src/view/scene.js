// Static world: low-poly ship cutaway, stations, festive decorations and a starfield.
import * as THREE from 'three';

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
};

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });
const glow = (color, intensity = 1.2) => mat(color, { emissive: color, emissiveIntensity: intensity });

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

// Where astronauts stand for each task. Keys match TASKS ids in contract.js.
export const STATION_SPOTS = {
  repairEngine: new THREE.Vector3(-4.5, 0, 0.2),
  makeO2: new THREE.Vector3(-1.5, 0, 0.2),
  cookFood: new THREE.Vector3(1.5, 0, 0.2),
  purifyWater: new THREE.Vector3(4.5, 0, 0.2),
  rest: new THREE.Vector3(0.75, 0, 2.0),
};

// Idle spots, one per astronaut (front of the deck).
export const HOME_SPOTS = [
  new THREE.Vector3(-4.5, 0, 1.6),
  new THREE.Vector3(-1.5, 0, 1.6),
  new THREE.Vector3(1.5, 0, 1.6),
  new THREE.Vector3(4.5, 0, 1.6),
];

function buildHull() {
  const g = new THREE.Group();
  const W = 12.5;

  // Deck and the curved hull (half cylinder open towards the camera).
  g.add(mesh(new THREE.BoxGeometry(W, 0.3, 4.4), mat(PALETTE.floor), 0, -0.15, 0.4));
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, W, 10, 1, true, Math.PI, Math.PI),
    mat(PALETTE.hull, { side: THREE.DoubleSide }),
  );
  shell.rotation.z = Math.PI / 2;
  shell.rotation.x = Math.PI / 2;
  shell.scale.set(1, 1, 0.8);
  shell.position.set(0, 1.0, -0.2);
  g.add(shell);

  // End caps with round portholes.
  for (const side of [-1, 1]) {
    const cap = mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.3, 10, 1, false, Math.PI, Math.PI), mat(PALETTE.hullDark), side * (W / 2), 1.0, -0.2);
    cap.rotation.z = Math.PI / 2;
    cap.rotation.x = Math.PI / 2;
    cap.scale.set(1, 1, 0.8);
    g.add(cap);
  }

  // Floor stripes.
  for (let x = -5.5; x <= 5.5; x += 1.1) {
    g.add(mesh(new THREE.BoxGeometry(0.05, 0.02, 4.2), mat(PALETTE.hullDark), x, 0.01, 0.4));
  }

  // Back wall with windows looking out to the stars.
  g.add(mesh(new THREE.BoxGeometry(W, 3.4, 0.2), mat(PALETTE.hullDark), 0, 1.7, -2.55));
  for (const x of [-3, 0, 3]) {
    const frame = mesh(new THREE.TorusGeometry(0.7, 0.12, 6, 12), mat(PALETTE.hullDark), x, 2.2, -2.38);
    g.add(frame);
    g.add(mesh(new THREE.CircleGeometry(0.7, 12), new THREE.MeshBasicMaterial({ color: 0x0b1440 }), x, 2.2, -2.42));
  }
  return g;
}

function buildStations() {
  const g = new THREE.Group();
  const makeConsole = (x, color) => {
    const c = new THREE.Group();
    c.add(mesh(new THREE.BoxGeometry(1.4, 1.0, 0.7), mat(PALETTE.hullDark), 0, 0.5, 0));
    const screen = mesh(new THREE.BoxGeometry(1.1, 0.5, 0.05), glow(color, 0.9), 0, 1.25, 0.05);
    screen.rotation.x = -0.3;
    c.add(screen);
    c.position.set(x, 0, -1.2);
    return c;
  };

  // Engine: a reactor core with a spinning glowing ring.
  const engine = makeConsole(-4.5, PALETTE.red);
  const core = mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.2, 8), glow(PALETTE.red, 0.6), 0, 1.1, -0.7);
  const ring = mesh(new THREE.TorusGeometry(0.6, 0.08, 6, 16), glow(PALETTE.gold, 1.5), 0, 1.4, -0.7);
  ring.rotation.x = Math.PI / 2;
  engine.add(core, ring);
  g.add(engine);

  // O2: green tanks.
  const o2 = makeConsole(-1.5, PALETTE.green);
  for (const dx of [-0.45, 0.45]) o2.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.8, 8), mat(PALETTE.green), dx, 0.9, -0.7));
  g.add(o2);

  // Galley: counter with a pot.
  const food = makeConsole(1.5, PALETTE.gold);
  food.add(mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.3, 8), mat(PALETTE.snow), 0.4, 1.15, -0.1));
  g.add(food);

  // Water: a big blue tank.
  const water = makeConsole(4.5, PALETTE.ice);
  water.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.0, 10), mat(PALETTE.ice, { transparent: true, opacity: 0.8 }), 0, 1.0, -0.7));
  g.add(water);

  // Rest: a cozy bunk mat in the middle front.
  g.add(mesh(new THREE.BoxGeometry(1.6, 0.12, 0.8), mat(PALETTE.red), 0, 0.06, 2.0));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.15, 0.6), mat(PALETTE.snow), -0.5, 0.18, 2.0));

  return { group: g, ring };
}

function buildDecorations() {
  const g = new THREE.Group();

  // Little Christmas tree in the back corner.
  const tree = new THREE.Group();
  tree.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 6), mat(0x6b4226), 0, 0.15, 0));
  [[0.7, 0.8, 0.6], [0.55, 0.7, 1.05], [0.38, 0.6, 1.45]].forEach(([r, h, y]) => tree.add(mesh(new THREE.ConeGeometry(r, h, 7), mat(PALETTE.green), 0, y, 0)));
  tree.add(mesh(new THREE.OctahedronGeometry(0.14), glow(PALETTE.gold, 2), 0, 1.85, 0));
  const ornaments = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const y = 0.5 + (i / 10) * 1.1;
    const r = 0.62 - (i / 10) * 0.4;
    const o = mesh(new THREE.SphereGeometry(0.06, 6, 4), glow([PALETTE.red, PALETTE.gold, PALETTE.snow][i % 3], 1), Math.cos(a) * r, y, Math.sin(a) * r);
    tree.add(o);
    ornaments.push(o);
  }
  tree.position.set(-0.0, 0, -1.6);
  tree.scale.setScalar(0.9);
  g.add(tree);

  // Wreath above the middle window.
  const wreath = mesh(new THREE.TorusGeometry(0.35, 0.1, 6, 12), mat(PALETTE.green), 0, 3.25, -2.3);
  wreath.add(mesh(new THREE.SphereGeometry(0.08, 6, 4), glow(PALETTE.red, 1), 0, -0.35, 0.08));
  g.add(wreath);

  // String lights along the top edge of the cutaway.
  const bulbs = [];
  const colors = [PALETTE.red, PALETTE.green, PALETTE.gold, PALETTE.ice];
  for (let i = 0; i < 26; i++) {
    const x = -6 + (i / 25) * 12;
    const y = 3.4 - Math.abs(Math.sin(i * 0.9)) * 0.15;
    const b = mesh(new THREE.SphereGeometry(0.07, 6, 4), glow(colors[i % 4], 1.5), x, y, -1.2);
    g.add(b);
    bulbs.push(b);
  }
  return { group: g, bulbs, ornaments };
}

function buildStarfield() {
  const count = 2500;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const tints = [new THREE.Color(PALETTE.snow), new THREE.Color(PALETTE.gold), new THREE.Color(PALETTE.ice), new THREE.Color(0xffc2cc)];
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(40 + Math.random() * 40);
    pos.set([v.x, v.y, v.z], i * 3);
    const c = tints[Math.floor(Math.random() * tints.length)];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.25, vertexColors: true, sizeAttenuation: true }));
}

// The destination planet: grows as the ship gets closer to landing.
function buildPlanet() {
  const planet = new THREE.Group();
  planet.add(mesh(new THREE.IcosahedronGeometry(1, 1), mat(0x3b7dd8, { emissive: 0x112244, emissiveIntensity: 0.6 })));
  const cap = mesh(new THREE.IcosahedronGeometry(1.02, 1), mat(PALETTE.snow, { emissive: 0x333333 }));
  cap.scale.set(0.6, 0.35, 0.6);
  cap.position.y = 0.8;
  planet.add(cap);
  planet.position.set(14, 9, -30);
  return planet;
}

export function buildWorld(scene) {
  scene.background = new THREE.Color(PALETTE.night);
  scene.fog = new THREE.Fog(PALETTE.night, 30, 90);

  scene.add(new THREE.HemisphereLight(0xffe8c8, 0x1a2040, 1.2));
  const warm = new THREE.PointLight(0xffb070, 30, 14);
  warm.position.set(0, 3, 1.5);
  scene.add(warm);
  const fill = new THREE.DirectionalLight(0xaabbff, 0.8);
  fill.position.set(3, 6, 8);
  scene.add(fill);

  const stars = buildStarfield();
  const planet = buildPlanet();
  const stations = buildStations();
  const deco = buildDecorations();
  scene.add(stars, planet, buildHull(), stations.group, deco.group);

  return {
    // Animate the world. t: seconds since start, progress: 0-1 landing progress.
    update(t, progress) {
      stars.rotation.y = t * 0.01;
      stars.rotation.x = t * 0.004;
      stations.ring.rotation.z = t * 2;
      deco.bulbs.forEach((b, i) => { b.material.emissiveIntensity = 0.6 + Math.max(0, Math.sin(t * 3 + i * 1.7)) * 1.4; });
      deco.ornaments.forEach((o, i) => { o.material.emissiveIntensity = 0.5 + Math.max(0, Math.sin(t * 2 + i)) * 1.2; });
      planet.scale.setScalar(1.5 + progress * 9);
      planet.rotation.y = t * 0.05;
    },
  };
}
