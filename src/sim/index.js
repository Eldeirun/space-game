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
      if (store.state.status === 'playing') {
        store.state.astronauts.filter(isAlive).forEach((a) => updateTask(store.state, a, dt));
      }
      store.emit('tick');
    },
  };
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
