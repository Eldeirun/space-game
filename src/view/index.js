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
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 300);

  // Top-down camera, tilted slightly so suits and props read as 3D.
  // Backs off far enough to fit the whole ship (plus room for the HUD) on any aspect ratio.
  const VIEW_W = 46, VIEW_H = 27, TILT = THREE.MathUtils.degToRad(28);
  const LOOK_AT = new THREE.Vector3(0, 0, 0.5);
  function fitCamera() {
    camera.aspect = window.innerWidth / window.innerHeight;
    const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
    const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
    const dist = Math.max(VIEW_H / 2 / Math.tan(halfV), VIEW_W / 2 / Math.tan(halfH));
    camera.position.set(0, Math.cos(TILT) * dist, Math.sin(TILT) * dist).add(LOOK_AT);
    camera.lookAt(LOOK_AT);
    camera.updateProjectionMatrix();
  }
  fitCamera();

  const world = buildWorld(scene);
  const crew = createCrew(scene, world.stations);
  const labels = createLabels(store, crew);
  const gameOver = createGameOver(store);
  const hud = createHud(store, (i) => `#${SUIT_COLORS[i % SUIT_COLORS.length].toString(16).padStart(6, '0')}`);
  const clock = new THREE.Clock();

  // Click an astronaut to select it. With one selected, click a station to send them there.
  // Click empty space to deselect.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...crew.pickables, ...world.pickables], true).filter((h) => h.object.visible);
    const astronaut = hits.find((h) => h.object.userData.astronautId != null);
    const station = hits.find((h) => h.object.userData.taskId != null);
    return { astronautId: astronaut?.object.userData.astronautId ?? null, taskId: station?.object.userData.taskId ?? null };
  }
  renderer.domElement.addEventListener('pointerdown', (event) => {
    const { status, selectedId } = store.state;
    if (status !== 'playing') return;
    const { astronautId, taskId } = pick(event);
    if (astronautId == null && taskId && selectedId != null) store.emit('assignTask', { id: selectedId, taskId });
    else store.emit('select', { id: astronautId });
  });
  renderer.domElement.addEventListener('pointermove', (event) => {
    const { astronautId, taskId } = pick(event);
    const clickable = astronautId != null || (taskId && store.state.selectedId != null);
    renderer.domElement.style.cursor = clickable ? 'pointer' : 'default';
  });

  window.addEventListener('resize', () => {
    fitCamera();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return {
    render() {
      const state = store.state;
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;
      world.update(t, state);
      crew.update(state, t, dt);
      labels.update(state);
      hud.update(state);
      gameOver.update(state);
      renderer.render(scene, camera);
      labels.render(scene, camera);
    },
  };
}
