// Simulation (owned by Person A). The only code that mutates store.state.
// Listens to view events ('select', 'assignTask', 'restart'); emits 'tick' every update.
import { RESOURCES, TASKS, createInitialState } from '../shared/contract.js';
import * as B from './balance.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const isAlive = (a) => a.health > 0;

function freshState() {
  const state = createInitialState();
  state.astronauts = B.ASTRONAUT_NAMES.map((name, i) => ({
    id: i + 1, name, health: 100, energy: 100, task: null, taskProgress: 0,
  }));
  return state;
}

export function initSim(store) {
  // Mutate in place: the view holds a reference to store.state.
  const reset = () => Object.assign(store.state, freshState());
  reset();

  const findAstronaut = (id) => store.state.astronauts.find((a) => a.id === id);

  store.on('select', ({ id }) => {
    store.state.selectedId = id;
  });

  store.on('assignTask', ({ id, taskId }) => {
    const astronaut = findAstronaut(id);
    if (store.state.status !== 'playing' || !astronaut || !isAlive(astronaut) || !TASKS[taskId]) return;
    astronaut.task = taskId;
    astronaut.taskProgress = 0;
  });

  store.on('restart', reset);

  return {
    update(dt) {
      const state = store.state;
      if (state.status === 'playing') {
        decayResources(state, dt);
        state.astronauts.filter(isAlive).forEach((a) => updateTask(state, a, dt));
        hurtCrew(state, dt);
        advanceLanding(state, dt);
        checkGameOver(store);
      }
      store.emit('tick');
    },
  };
}

function decayResources(state, dt) {
  for (const r of RESOURCES) {
    state.resources[r] = clamp(state.resources[r] - B.DECAY[r] * dt, 0, 100);
  }
}

// Each empty resource damages every living astronaut. Dead astronauts drop their task.
function hurtCrew(state, dt) {
  const emptyCount = RESOURCES.filter((r) => state.resources[r] === 0).length;
  if (emptyCount === 0) return;
  for (const a of state.astronauts.filter(isAlive)) {
    a.health = clamp(a.health - B.EMPTY_RESOURCE_DAMAGE * emptyCount * dt, 0, 100);
    if (!isAlive(a)) goIdle(a);
  }
}

function advanceLanding(state, dt) {
  const speed = state.resources.engine > B.ENGINE_FAST_THRESHOLD ? B.ENGINE_FAST_MULTIPLIER : 1;
  state.progress = clamp(state.progress + (speed * dt) / B.LANDING_TIME, 0, 1);
}

function checkGameOver(store) {
  const state = store.state;
  let result = null;
  if (state.resources.engine === 0) result = ['lost', 'The engine failed.'];
  else if (!state.astronauts.some(isAlive)) result = ['lost', 'The whole crew died.'];
  else if (state.progress >= 1) result = ['won', 'The ship landed in time for Christmas!'];
  if (!result) return;

  const [status, reason] = result;
  state.status = status;
  store.emit('gameOver', { status, reason });
}

// Advance one astronaut's task. taskProgress is 0-1.
function updateTask(state, astronaut, dt) {
  const task = TASKS[astronaut.task];
  if (!task) return;

  if (task.id === 'rest') {
    astronaut.energy = clamp(astronaut.energy + B.REST_ENERGY_GAIN * dt, 0, 100);
  } else {
    astronaut.energy = clamp(astronaut.energy - B.WORK_ENERGY_COST * dt, 0, 100);
    if (astronaut.energy === 0) return goIdle(astronaut); // exhausted: task abandoned
  }

  astronaut.taskProgress += dt / task.duration;
  if (astronaut.taskProgress >= 1) {
    for (const [resource, delta] of Object.entries(task.effect)) {
      state.resources[resource] = clamp(state.resources[resource] + delta, 0, 100);
    }
    goIdle(astronaut);
  }
}

function goIdle(astronaut) {
  astronaut.task = null;
  astronaut.taskProgress = 0;
}
