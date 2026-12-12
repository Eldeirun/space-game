// View (owned by Person B). Draws store.state as isometric pixel art and emits user input events.
// Reads store.state only; never mutates it.
import { isOnDeck } from '../shared/contract.js';
import { makeCanvas, makeProjection } from './pixel.js';
import { createWorld } from './world.js';
import { createCrew, CREW_COLORS } from './aliens.js';
import { createHud } from './hud.js';
import { createLabels } from './labels.js';
import { createPauseMenu } from './pausemenu.js';
import { createSounds } from './sounds.js';
import { createCheatToggle } from './cheatmode.js';
import { createCutscenes } from './cutscenes.js';
import { createSpeedControl } from './speed.js';
import { createRoster } from './roster.js';
import { createRecorder } from './recorder.js';
import { createDebrief } from './debrief.js';
import { createCat } from './cat.js';
import { createVent } from './vent.js';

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
  const cat = createCat();   // easter eggs
  const vent = createVent();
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
  const pauseMenu = createPauseMenu(store);
  createSounds(store);
  const cheatToggle = createCheatToggle(store);
  const recorder = createRecorder(store);
  const debrief = createDebrief(store, recorder);
  const cutscenes = createCutscenes(store, { onEndingDone: debrief.start });
  const speed = createSpeedControl(store);
  const crewColor = (i) => `#${CREW_COLORS[i % CREW_COLORS.length].toString(16).padStart(6, '0')}`;
  const hud = createHud(store, crewColor);
  const roster = createRoster(store, crewColor); // after the HUD: it goes inside the .hud layer

  // Click an alien to select it. With one selected, click a station to give it that task,
  // or anywhere else on the deck to walk there. Click outside the ship to deselect.
  // Clicking the pet cat just shows its portrait.
  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / scale, ny = (event.clientY - rect.top) / scale;
    const astronautId = crew.hit(nx, ny);
    const onCat = astronautId == null && cat.hit(nx, ny);
    const floor = view.unproject(nx, ny);
    const taskId = astronautId == null && !onCat ? world.stationAt(floor) : null;
    const onDeck = astronautId == null && !onCat && !taskId && isOnDeck(floor.x, floor.y);
    return { astronautId, onCat, taskId, floor, onDeck };
  }
  canvas.addEventListener('pointerdown', (event) => {
    const { status, selectedId } = store.state;
    if (status !== 'playing') return;
    const { astronautId, onCat, taskId, floor, onDeck } = pick(event);
    if (onCat) cat.showPortrait();
    else if (selectedId != null && taskId) store.emit('assignTask', { id: selectedId, taskId });
    else if (selectedId != null && onDeck) store.emit('moveTo', { id: selectedId, x: floor.x, y: floor.y });
    else store.emit('select', { id: astronautId });
  });
  canvas.addEventListener('pointermove', (event) => {
    const { astronautId, onCat, taskId, onDeck } = pick(event);
    const selected = store.state.selectedId != null;
    canvas.style.cursor = astronautId != null || onCat || (selected && taskId) ? 'pointer' : selected && onDeck ? 'crosshair' : 'default';
  });

  const start = performance.now();
  let lastFrame = start;

  return {
    render() {
      const now = performance.now();
      const t = (now - start) / 1000;
      const realDt = Math.min((now - lastFrame) / 1000, 0.1); // same clamp as main.js
      lastFrame = now;
      recorder.update(store.state, realDt);
      const playing = store.state.status === 'playing';
      cat.update(realDt * store.state.speed, playing);
      vent.update(realDt * store.state.speed, playing);

      // During the end-of-run replay, draw the recorded frame instead of the live state.
      const state = debrief.displayState() ?? store.state;

      world.drawSpace(ctx, canvas.width, canvas.height, t, state);
      ctx.drawImage(staticLayer.canvas, 0, 0);
      world.drawBack(ctx, P, t);
      vent.drawFloor(ctx, P);

      // Floor markers, then props and crew sorted back to front, then the front rail and engines.
      const { list, floor } = crew.drawables(P, t, state);
      floor.forEach((draw) => draw(ctx));
      const extras = [cat.drawable(P, t), vent.drawable(P, t)].filter(Boolean);
      [...world.drawables(P, t, state), ...list, ...extras].sort((a, b) => a.depth - b.depth).forEach((d) => d.draw(ctx));
      world.drawFront(ctx, P, t, state);

      labels.update(state);
      hud.update(state);
      roster.update(state);

      const live = store.state;
      pauseMenu.update(live);
      cheatToggle.update(live);
      cutscenes.update(live);
      speed.update(live);
      debrief.update();
    },
  };
}
