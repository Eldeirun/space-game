// Astronauts: chunky white EVA suits with an identity stripe, gold visor, googly eyes and a Santa hat.
// Positions come from store.state (sim walks them); this file only animates.
import * as THREE from 'three';
import { STATIONS } from '../shared/contract.js';
import { PALETTE, toWorld } from './scene.js';

export const SUIT_COLORS = [PALETTE.red, PALETTE.green, PALETTE.gold, PALETTE.ice];
const SUIT_WHITE = 0xeef0f5;
const DEAD_GREY = 0x6a6f82;
const SCALE = 1.7;

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, ...extra });

function part(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

// A limb hanging from a pivot so it can swing: white tube, colored stripe, and a glove/boot at the end.
function limb(suit, stripe, endMaterial, endGeometry, length, x, y) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  pivot.add(part(new THREE.CapsuleGeometry(0.11, length, 3, 8), suit, 0, -length / 2 - 0.05, 0));
  pivot.add(part(new THREE.CylinderGeometry(0.125, 0.125, 0.07, 8), stripe, 0, -length * 0.35, 0));
  pivot.add(part(endGeometry, endMaterial, 0, -length - 0.14, 0.03));
  return pivot;
}

// Built facing +z, feet at y = 0.
function buildAstronaut(color) {
  const suit = std(SUIT_WHITE);
  const stripe = std(color, { emissive: color, emissiveIntensity: 0 });
  const grey = std(0x6b7088);
  const dark = std(0x3a3f55);

  const root = new THREE.Group();  // placed on the deck, turns to face
  const body = new THREE.Group();  // bobs, waddles, lies down
  root.add(body);
  root.scale.setScalar(SCALE);

  // Torso, chest control box and waist stripe.
  const torso = part(new THREE.CapsuleGeometry(0.3, 0.28, 4, 10), suit, 0, 0.72, 0);
  torso.scale.set(1.15, 1, 0.95);
  body.add(torso);
  body.add(part(new THREE.BoxGeometry(0.32, 0.18, 0.1), grey, 0, 0.78, 0.29));
  [PALETTE.red, PALETTE.green, PALETTE.gold].forEach((c, i) => {
    body.add(part(new THREE.SphereGeometry(0.025, 6, 4), std(c, { emissive: c, emissiveIntensity: 1 }), -0.08 + i * 0.08, 0.8, 0.345));
  });
  body.add(part(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 12), stripe, 0, 0.5, 0));

  // Life-support backpack with a stripe and a wobbly antenna.
  body.add(part(new THREE.BoxGeometry(0.55, 0.62, 0.26), suit, 0, 0.8, -0.36));
  body.add(part(new THREE.BoxGeometry(0.56, 0.08, 0.27), stripe, 0, 1.0, -0.36));
  const antenna = new THREE.Group();
  antenna.position.set(0.18, 1.1, -0.42);
  antenna.add(part(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), dark, 0, 0.2, 0));
  const blinker = part(new THREE.SphereGeometry(0.045, 6, 4), std(PALETTE.red, { emissive: PALETTE.red, emissiveIntensity: 1 }), 0, 0.42, 0);
  antenna.add(blinker);
  body.add(antenna);

  // Oversized helmet: neck ring, white shell, gold visor with googly eyes.
  body.add(part(new THREE.TorusGeometry(0.22, 0.05, 6, 14), grey, 0, 1.08, 0).rotateX(Math.PI / 2));
  body.add(part(new THREE.SphereGeometry(0.4, 14, 10), suit, 0, 1.42, 0));
  const visor = part(new THREE.SphereGeometry(0.34, 14, 10), std(0xe0a83a, { metalness: 0.7, roughness: 0.25, emissive: 0x8a5a10, emissiveIntensity: 0.5 }), 0, 1.45, 0.16);
  visor.scale.set(1, 1, 0.8);
  body.add(visor);
  for (const side of [-1, 1]) {
    // Googly eyes; pupils look up at the camera.
    const eye = part(new THREE.SphereGeometry(0.1, 10, 8), std(0xffffff, { roughness: 0.3 }), side * 0.13, 1.5, 0.4);
    eye.add(part(new THREE.SphereGeometry(0.05, 8, 6), std(0x111111), 0.01 * side, 0.06, 0.06));
    body.add(eye);
  }

  // Santa hat perched on the helmet.
  const hat = new THREE.Group();
  hat.add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 8), std(PALETTE.red)));
  hat.add(part(new THREE.TorusGeometry(0.2, 0.05, 6, 12), std(PALETTE.snow), 0, -0.18, 0).rotateX(Math.PI / 2));
  hat.add(part(new THREE.SphereGeometry(0.07, 6, 4), std(PALETTE.snow), 0.07, 0.2, 0));
  hat.position.set(0.05, 1.82, -0.2); // pushed back so the visor stays visible from above
  hat.rotation.set(-0.5, 0, -0.3);
  body.add(hat);

  // Stubby arms and legs.
  const glove = new THREE.SphereGeometry(0.12, 8, 6);
  const boot = new THREE.BoxGeometry(0.2, 0.14, 0.3);
  const arms = [-1, 1].map((side) => limb(suit, stripe, grey, glove, 0.3, side * 0.42, 0.95));
  const legs = [-1, 1].map((side) => limb(suit, stripe, dark, boot, 0.22, side * 0.15, 0.48));
  arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * 0.35; });
  body.add(...arms, ...legs);

  // Floor markers: identity-colored shadow, and a pulsing selection ring.
  const shadow = part(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35 }), 0, 0.03, 0);
  shadow.rotation.x = -Math.PI / 2;
  const ring = part(new THREE.TorusGeometry(0.62, 0.06, 6, 28), new THREE.MeshBasicMaterial({ color: PALETTE.gold }), 0, 0.05, 0);
  ring.rotation.x = Math.PI / 2;
  root.add(shadow, ring);

  return { root, body, suit, stripe, ring, arms, legs, blinker, color };
}

// Where to draw an astronaut: sim position, nudged apart when several share a station,
// and on a bunk when resting.
function drawSpot(a, state, stations, out) {
  out.copy(toWorld(a));
  const spot = STATIONS[a.task];
  if (!spot || Math.hypot(spot.x - a.x, spot.y - a.y) > 0.05) return out;
  const sharing = state.astronauts.filter((b) => b.task === a.task && b.x === spot.x && b.y === spot.y);
  const facing = stations[a.task].facing;
  let k = sharing.indexOf(a) - (sharing.length - 1) / 2; // spread sideways along the console
  if (a.task === 'rest') {
    out.copy(stations.rest.consolePos);
    k = sharing.indexOf(a) % 2 ? 0.75 : -0.75; // one per bunk
  }
  out.x += Math.cos(facing) * k * 1.1;
  out.z -= Math.sin(facing) * k * 1.1;
  return out;
}

export function createCrew(scene, stations) {
  const entries = new Map(); // astronaut id -> entry
  const pickables = [];
  const target = new THREE.Vector3();

  function entryFor(astronaut, index) {
    let e = entries.get(astronaut.id);
    if (!e) {
      e = buildAstronaut(SUIT_COLORS[index % SUIT_COLORS.length]);
      e.root.position.copy(toWorld(astronaut));
      e.body.traverse((o) => { o.userData.astronautId = astronaut.id; });

      // Line from a walking astronaut to its destination.
      e.path = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineDashedMaterial({ color: e.color, dashSize: 0.5, gapSize: 0.35, transparent: true, opacity: 0.8 }),
      );
      scene.add(e.root, e.path);
      pickables.push(e.body);
      entries.set(astronaut.id, e);
    }
    return e;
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
        const dead = a.health <= 0;
        const spot = STATIONS[a.task];
        const walking = !dead && spot && Math.hypot(spot.x - a.x, spot.y - a.y) > 0.05;
        const working = !dead && spot && !walking && a.task !== 'rest';
        const lying = dead || (a.task === 'rest' && !walking);

        // Follow the sim position closely; smooth only the nudges.
        e.root.position.lerp(drawSpot(a, state, stations, target), 1 - Math.exp(-dt * 12));

        // Face the walking direction, or the console while working/resting.
        let facing = e.root.rotation.y;
        if (walking) facing = Math.atan2(spot.x - a.x, spot.y - a.y);
        else if (spot && !dead) facing = stations[a.task].facing + (a.task === 'rest' ? Math.PI : 0);
        const turn = Math.atan2(Math.sin(facing - e.root.rotation.y), Math.cos(facing - e.root.rotation.y));
        e.root.rotation.y += turn * Math.min(1, dt * 10);

        // Poses: waddle when walking, busy hands when working, flat on the back when resting/dead.
        const swing = walking ? Math.sin(t * 12 + i) : 0;
        e.legs[0].rotation.x = swing * 0.7;
        e.legs[1].rotation.x = -swing * 0.7;
        e.arms[0].rotation.x = working ? -1.2 + Math.sin(t * 14 + i) * 0.3 : -swing * 0.6;
        e.arms[1].rotation.x = working ? -1.2 + Math.cos(t * 14 + i) * 0.3 : swing * 0.6;
        e.body.rotation.z = walking ? swing * 0.12 : 0;
        e.body.rotation.x += ((lying ? -Math.PI / 2 : 0) - e.body.rotation.x) * Math.min(1, dt * 6);
        // Lying on the back puts the head at z = -1.4, so shift forward to stay centred; bunks are 0.35 high.
        const onBunk = lying && !dead ? 0.35 / SCALE : 0;
        e.body.position.y = lying ? 0.45 + onBunk : Math.abs(swing) * 0.08 + (walking ? 0 : Math.sin(t * 2 + i) * 0.03);
        e.body.position.z = lying ? 0.7 : 0;

        // Colors: grey when dead, glowing stripe when selected, blinking antenna.
        const selected = state.selectedId === a.id;
        e.suit.color.setHex(dead ? DEAD_GREY : SUIT_WHITE);
        e.stripe.color.setHex(dead ? DEAD_GREY : e.color);
        e.stripe.emissiveIntensity = selected ? 0.6 + Math.sin(t * 6) * 0.3 : 0;
        e.blinker.visible = !dead && Math.sin(t * 4 + i) > 0;
        e.ring.visible = selected;
        e.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.08);

        // Dashed path to the station while walking.
        e.path.visible = walking;
        if (walking) {
          e.path.geometry.setFromPoints([e.root.position.clone().setY(0.1), toWorld(spot, 0.1)]);
          e.path.computeLineDistances();
        }
      });
      for (const [id, e] of entries) if (!seen.has(id)) { e.root.visible = false; e.path.visible = false; }
    },
  };
}
