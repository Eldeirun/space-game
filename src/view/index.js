// View (owned by Person B). Draws store.state as isometric pixel art and emits user input events.
// Reads store.state only; never mutates it.
import { isOnDeck } from '../shared/contract.js';
import { makeCanvas, makeProjection } from './pixel.js';
import { createWorld } from './world.js';
import { createCrew, CREW_COLORS } from './aliens.js';
import { createHud } from './hud.js';
import { createLabels } from './labels.js';
import { createGameOver } from './gameover.js';
import { createPauseMenu } from './pausemenu.js';
import { createSounds } from './sounds.js';
import { createCheatToggle } from './cheatmode.js';
import { createCutscenes } from './cutscenes.js';
import { createSpeedControl } from './speed.js';
import { createRoster } from './roster.js';

// The ship's bounding box in native pixels is about 380 x 230; pick the largest whole-number
// zoom that fits it, so every art pixel is an exact square of screen pixels.
const SHIP_W = 390, SHIP_H = 235;

export function initView(store) {
  const { canvas, ctx } = makeCanvas(1, 1);
  canvas.className = 'pixel-canvas';
  document.body.appendChild(canvas);

  const view = makeProjection();
  const P = view.project;
  let scale = 1, staticLayer = null;

  const world = createWorld();
  const crew = createCrew();
  view.toScreen = (nx, ny) => ({ x: nx * scale, y: ny * scale });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    scale = Math.max(1, Math.floor(Math.min(w / SHIP_W, h / SHIP_H)));
    canvas.width = Math.ceil(w / scale);
    canvas.height = Math.ceil(h / scale);
    canvas.style.width = `${canvas.width * scale}px`;
    canvas.style.height = `${canvas.height * scale}px`;
    ctx.imageSmoothingEnabled = false;
    // Centre the ship (plan x from -20 to 20, so the middle is x = 0, y = 0), nudged down a little.
    view.origin.x = Math.round(canvas.width / 2);
    view.origin.y = Math.round(canvas.height / 2 + 6);
    staticLayer = makeCanvas(canvas.width, canvas.height);
    world.drawStatic(staticLayer.ctx, P);
  }
  resize();
  window.addEventListener('resize', resize);

  const labels = createLabels(store, crew, view);
  const gameOver = createGameOver(store);
  const pauseMenu = createPauseMenu(store);
  createSounds(store);
  const cheatToggle = createCheatToggle(store);
  const cutscenes = createCutscenes(store);
  const speed = createSpeedControl(store);
  const crewColor = (i) => `#${CREW_COLORS[i % CREW_COLORS.length].toString(16).padStart(6, '0')}`;
  const hud = createHud(store, crewColor);
  const roster = createRoster(store, crewColor); // after the HUD: it goes inside the .hud layer

  // Click an alien to select it. With one selected, click a station to give it that task,
  // or anywhere else on the deck to walk there. Click outside the ship to deselect.
  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / scale, ny = (event.clientY - rect.top) / scale;
    const astronautId = crew.hit(nx, ny);
    const floor = view.unproject(nx, ny);
    const taskId = astronautId == null ? world.stationAt(floor) : null;
    const onDeck = astronautId == null && !taskId && isOnDeck(floor.x, floor.y);
    return { astronautId, taskId, floor, onDeck };
  }
  canvas.addEventListener('pointerdown', (event) => {
    const { status, selectedId } = store.state;
    if (status !== 'playing') return;
    const { astronautId, taskId, floor, onDeck } = pick(event);
    if (selectedId != null && taskId) store.emit('assignTask', { id: selectedId, taskId });
    else if (selectedId != null && onDeck) store.emit('moveTo', { id: selectedId, x: floor.x, y: floor.y });
    else store.emit('select', { id: astronautId });
  });
  canvas.addEventListener('pointermove', (event) => {
    const { astronautId, taskId, onDeck } = pick(event);
    const selected = store.state.selectedId != null;
    canvas.style.cursor = astronautId != null || (selected && taskId) ? 'pointer' : selected && onDeck ? 'crosshair' : 'default';
  });

  const start = performance.now();

  return {
    render() {
      const state = store.state;
      const t = (performance.now() - start) / 1000;

      world.drawSpace(ctx, canvas.width, canvas.height, t, state);
      ctx.drawImage(staticLayer.canvas, 0, 0);
      world.drawBack(ctx, P, t);

      // Floor markers, then props and crew sorted back to front, then the front rail and engines.
      const { list, floor } = crew.drawables(P, t, state);
      floor.forEach((draw) => draw(ctx));
      [...world.drawables(P, t, state), ...list].sort((a, b) => a.depth - b.depth).forEach((d) => d.draw(ctx));
      world.drawFront(ctx, P, t, state);

      labels.update(state);
      hud.update(state);
      gameOver.update(state);
      pauseMenu.update(state);
      cheatToggle.update(state);
      cutscenes.update(state);
      speed.update(state);
      roster.update(state);
    },
  };
}
