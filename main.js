// Boot only. FROZEN after scaffold: game logic goes in src/sim, rendering in src/view.
import { createStore } from './src/shared/contract.js';
import { initSim } from './src/sim/index.js';
import { initView } from './src/view/index.js';

const store = createStore();
const sim = initSim(store);
const view = initView(store);

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.1); // seconds, clamped so tab-switches don't jump the sim
  last = now;
  sim.update(dt);
  view.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
