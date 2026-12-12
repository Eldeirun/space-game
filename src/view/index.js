// View (owned by Person B). Renders store.state with three.js and emits user input events.
// Reads store.state only; never mutates it.
import * as THREE from 'three';
import { buildWorld } from './scene.js';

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
  const clock = new THREE.Clock();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return {
    render() {
      const state = store.state;
      const t = clock.getElapsedTime();
      world.update(t, state.progress);
      renderer.render(scene, camera);
    },
  };
}
