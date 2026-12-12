// View (owned by Person B). Renders store.state with three.js and emits user input events.
// Reads store.state only; never mutates it.
import * as THREE from 'three';
import { buildWorld } from './scene.js';
import { createCrew, SUIT_COLORS } from './crew.js';
import { createHud } from './hud.js';
import { createLabels } from './labels.js';
import { createGameOver } from './gameover.js';

export function initView(store) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 4.2, 11);
  camera.lookAt(0, 1.2, 0);

  const world = buildWorld(scene);
  const crew = createCrew(scene);
  const labels = createLabels(store, crew);
  const gameOver = createGameOver(store);
  const hud = createHud(store, (i) => `#${SUIT_COLORS[i % SUIT_COLORS.length].toString(16).padStart(6, '0')}`);
  const clock = new THREE.Clock();

  // Click an astronaut to select it; click empty space to deselect.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(crew.pickables, true).find((h) => h.object.visible);
    return hit ? hit.object.userData.astronautId ?? null : null;
  }
  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (store.state.status !== 'playing') return;
    store.emit('select', { id: pick(event) });
  });
  renderer.domElement.addEventListener('pointermove', (event) => {
    renderer.domElement.style.cursor = pick(event) != null ? 'pointer' : 'default';
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return {
    render() {
      const state = store.state;
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;
      world.update(t, state.progress);
      crew.update(state, t, dt);
      labels.update(state);
      hud.update(state);
      gameOver.update(state);
      renderer.render(scene, camera);
      labels.render(scene, camera);
    },
  };
}
