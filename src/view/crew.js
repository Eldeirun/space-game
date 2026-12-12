// The crew, drawn as goofy little green aliens (the state still calls them "astronauts").
// Positions come from store.state (sim walks them); this file only animates.
import * as THREE from 'three';
import { STATIONS } from '../shared/contract.js';
import { PALETTE, toWorld } from './scene.js';

// Uniform (identity) color per crew member; also used by the HUD and name tags.
export const SUIT_COLORS = [PALETTE.red, 0xff7eb6, PALETTE.gold, PALETTE.ice];
const SKIN_GREEN = 0x7ed957;
const DEAD_GREY = 0x6a6f82;
const SCALE = 1.7;

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, ...extra });

function part(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

// A skinny limb hanging from a pivot so it can swing: green tube, uniform cuff, and a hand/foot at the end.
function limb(skin, uniform, endGeometry, length, x, y) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  pivot.add(part(new THREE.CapsuleGeometry(0.07, length, 3, 6), skin, 0, -length / 2 - 0.05, 0));
  pivot.add(part(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8), uniform, 0, -0.06, 0));
  pivot.add(part(endGeometry, skin, 0, -length - 0.12, 0.04));
  return pivot;
}

// Classic little green alien: huge bulb head, big black slanted eyes, antennae, crew uniform
// in the identity color, and a Santa hat. Built facing +z, feet at y = 0.
function buildAlien(color) {
  const skin = std(SKIN_GREEN);
  const uniform = std(color, { emissive: color, emissiveIntensity: 0 }); // the "stripe": glows when selected
  const eyeBlack = std(0x0b0d14, { roughness: 0.1, metalness: 0.4 });
  const white = std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 });

  const root = new THREE.Group();  // placed on the deck, turns to face
  const body = new THREE.Group();  // bobs, waddles, lies down
  root.add(body);
  root.scale.setScalar(SCALE);

  // Little pear-shaped body in a crew uniform with a gold belt buckle.
  const torso = part(new THREE.CapsuleGeometry(0.24, 0.22, 4, 10), uniform, 0, 0.62, 0);
  torso.scale.set(1, 1, 0.85);
  body.add(torso);
  body.add(part(new THREE.CylinderGeometry(0.255, 0.255, 0.07, 12), std(0x2a2f45), 0, 0.5, 0));
  body.add(part(new THREE.BoxGeometry(0.1, 0.08, 0.05), std(PALETTE.gold, { metalness: 0.6 }), 0, 0.5, 0.23));
  body.add(part(new THREE.CylinderGeometry(0.06, 0.08, 0.18, 6), skin, 0, 0.95, 0)); // neck

  // Everything from here to the hat goes on the head, which is tilted back on the neck
  // so the face looks up at the top-down camera.
  const head = new THREE.Group();

  // The big head: wide bulb on top, narrower chin below (teardrop).
  const dome = part(new THREE.SphereGeometry(0.5, 16, 12), skin, 0, 1.5, 0);
  dome.scale.set(1.12, 0.95, 1);
  const chin = part(new THREE.SphereGeometry(0.3, 12, 8), skin, 0, 1.17, 0.06);
  chin.scale.set(1, 1, 0.9);
  head.add(dome, chin);

  // Huge slanted black eyes with goofy sparkles.
  for (const side of [-1, 1]) {
    const eye = part(new THREE.SphereGeometry(0.19, 14, 10), eyeBlack, side * 0.22, 1.42, 0.36);
    eye.scale.set(1.15, 0.7, 0.55);
    eye.rotation.set(-0.35, side * 0.35, side * 0.45); // outer corners up
    eye.add(part(new THREE.SphereGeometry(0.06, 8, 6), white, side * -0.05, 0.06, 0.16));
    eye.add(part(new THREE.SphereGeometry(0.03, 6, 4), white, side * 0.07, -0.05, 0.16));
    head.add(eye);
  }
  // Small happy mouth.
  const mouth = part(new THREE.TorusGeometry(0.06, 0.015, 4, 10, Math.PI), std(0x1d3a1a), 0, 1.15, 0.33);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  // Two wobbly antennae with glowing bobbles (they blink).
  const blinker = std(color, { emissive: color, emissiveIntensity: 1.5 });
  for (const side of [-1, 1]) {
    const antenna = new THREE.Group();
    antenna.position.set(side * 0.22, 1.88, 0.05);
    antenna.rotation.z = side * -0.45;
    antenna.add(part(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 4), skin, 0, 0.2, 0));
    antenna.add(part(new THREE.SphereGeometry(0.075, 8, 6), blinker, 0, 0.42, 0));
    head.add(antenna);
  }

  // Santa hat perched on the back of the head, between the antennae.
  const hat = new THREE.Group();
  hat.add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 8), std(PALETTE.red)));
  hat.add(part(new THREE.TorusGeometry(0.2, 0.05, 6, 12), std(PALETTE.snow), 0, -0.18, 0).rotateX(Math.PI / 2));
  hat.add(part(new THREE.SphereGeometry(0.07, 6, 4), std(PALETTE.snow), 0.07, 0.2, 0));
  hat.position.set(0.05, 1.98, -0.25);
  hat.rotation.set(-0.6, 0, -0.3);
  head.add(hat);
  head.children.forEach((c) => { c.position.y -= 1.0; }); // pivot at the neck
  head.position.y = 1.0;
  head.rotation.x = -0.5;
  body.add(head);

  // Skinny arms and legs with round hands and big flat feet.
  const hand = new THREE.SphereGeometry(0.09, 8, 6);
  const foot = new THREE.SphereGeometry(0.12, 8, 6).scale(1, 0.5, 1.5);
  const arms = [-1, 1].map((side) => limb(skin, uniform, hand, 0.32, side * 0.3, 0.82));
  const legs = [-1, 1].map((side) => limb(skin, uniform, foot, 0.22, side * 0.12, 0.42));
  arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * 0.35; });
  body.add(...arms, ...legs);

  // Floor markers: identity-colored shadow, and a pulsing selection ring.
  const shadow = part(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35 }), 0, 0.03, 0);
  shadow.rotation.x = -Math.PI / 2;
  const ring = part(new THREE.TorusGeometry(0.62, 0.06, 6, 28), new THREE.MeshBasicMaterial({ color: PALETTE.gold }), 0, 0.05, 0);
  ring.rotation.x = Math.PI / 2;
  root.add(shadow, ring);

  return { root, body, skin, uniform, ring, arms, legs, blinker, color };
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
      e = buildAlien(SUIT_COLORS[index % SUIT_COLORS.length]);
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
        // Lying on the back puts the head at z = -1.5, so shift forward to stay centred; bunks are 0.35 high.
        const onBunk = lying && !dead ? 0.35 / SCALE : 0;
        e.body.position.y = lying ? 0.55 + onBunk : Math.abs(swing) * 0.08 + (walking ? 0 : Math.sin(t * 2 + i) * 0.03);
        e.body.position.z = lying ? 0.8 : 0;

        // Colors: grey when dead, glowing uniform when selected, blinking antennae.
        const selected = state.selectedId === a.id;
        e.skin.color.setHex(dead ? DEAD_GREY : SKIN_GREEN);
        e.uniform.color.setHex(dead ? DEAD_GREY : e.color);
        e.uniform.emissiveIntensity = selected ? 0.6 + Math.sin(t * 6) * 0.3 : 0;
        e.blinker.emissiveIntensity = dead ? 0 : 0.4 + Math.max(0, Math.sin(t * 4 + i)) * 1.6;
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
