// Astronaut meshes: capsule bodies at stations, animated from store.state (read-only).
import * as THREE from 'three';
import { PALETTE, STATION_SPOTS, HOME_SPOTS } from './scene.js';

export const SUIT_COLORS = [PALETTE.red, PALETTE.green, PALETTE.gold, PALETTE.ice];
const DEAD_COLOR = 0x555a6e;

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, ...extra });

function buildAstronaut(color) {
  const root = new THREE.Group();   // positioned on the deck
  const body = new THREE.Group();   // bobs / tilts
  root.add(body);

  const suit = std(color, { emissive: color, emissiveIntensity: 0 });
  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 4, 8), suit);
  capsule.position.y = 0.55;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), std(PALETTE.snow));
  helmet.position.y = 1.15;
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), std(0x1b2a5c, { roughness: 0.1, metalness: 0.6, emissive: 0x223366, emissiveIntensity: 0.4 }));
  visor.scale.set(1, 0.7, 0.6);
  visor.position.set(0, 1.15, 0.16);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.18), std(PALETTE.snow));
  pack.position.set(0, 0.7, -0.3);

  // Santa hat.
  const hat = new THREE.Group();
  hat.add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 8), std(PALETTE.red)));
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 12), std(PALETTE.snow));
  brim.rotation.x = Math.PI / 2;
  brim.position.y = -0.17;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), std(PALETTE.snow));
  pom.position.set(0.06, 0.18, 0);
  hat.add(brim, pom);
  hat.position.set(0, 1.5, 0);
  hat.rotation.z = -0.25;

  body.add(capsule, helmet, visor, pack, hat);

  // Selection ring on the floor.
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.05, 6, 24),
    new THREE.MeshBasicMaterial({ color: PALETTE.gold }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  return { root, body, suit, ring, color };
}

export function createCrew(scene) {
  const entries = new Map(); // astronaut id -> entry
  const pickables = [];
  const tmp = new THREE.Vector3();

  function entryFor(astronaut, index) {
    let e = entries.get(astronaut.id);
    if (!e) {
      e = buildAstronaut(SUIT_COLORS[index % SUIT_COLORS.length]);
      e.index = index;
      e.root.position.copy(HOME_SPOTS[index % HOME_SPOTS.length]);
      e.root.traverse((o) => { o.userData.astronautId = astronaut.id; });
      e.ring.userData.astronautId = undefined; // ring is not clickable
      scene.add(e.root);
      pickables.push(e.body);
      entries.set(astronaut.id, e);
    }
    return e;
  }

  function targetFor(astronaut, index) {
    const spot = STATION_SPOTS[astronaut.task];
    if (!spot) return tmp.copy(HOME_SPOTS[index % HOME_SPOTS.length]);
    // Spread astronauts sharing a station so they don't overlap.
    return tmp.copy(spot).add(new THREE.Vector3((index - 1.5) * 0.3, 0, 0));
  }

  return {
    pickables,
    entries,

    // Sync meshes with state. t: elapsed seconds, dt: frame seconds.
    update(state, t, dt) {
      const seen = new Set();
      state.astronauts.forEach((a, i) => {
        const e = entryFor(a, i);
        seen.add(a.id);
        e.root.visible = true;
        const dead = a.health <= 0;
        const selected = state.selectedId === a.id;

        // Move towards the station of the current task.
        const target = targetFor(a, i);
        const k = 1 - Math.exp(-dt * 3);
        if (!dead) e.root.position.lerp(target, k);

        // Face the console while working, the camera otherwise.
        const working = a.task && a.task !== 'rest';
        const facing = working ? Math.PI : 0;
        e.root.rotation.y += (facing - e.root.rotation.y) * k;

        // Pose: float in zero-g, lie down when resting or dead.
        const lying = dead || a.task === 'rest';
        const tilt = lying ? Math.PI / 2 : working ? Math.sin(t * 8 + i) * 0.05 : 0;
        e.body.rotation.z += (tilt - e.body.rotation.z) * Math.min(1, k * 3);
        e.body.position.y = lying ? 0.35 : 0.08 + Math.sin(t * 2 + i * 1.3) * 0.06;

        e.suit.color.setHex(dead ? DEAD_COLOR : e.color);
        e.suit.emissiveIntensity = selected ? 0.35 + Math.sin(t * 5) * 0.15 : 0;
        e.ring.visible = selected;
        e.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
      });
      for (const [id, e] of entries) if (!seen.has(id)) e.root.visible = false;
    },
  };
}
