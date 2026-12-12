// Simulation (owned by Person A). The only code that mutates store.state.
// Listens to view events ('select', 'assignTask', 'moveTo', 'setCheatMode', 'start', 'restart', 'pause', 'resume', 'setSpeed');
// emits 'tick' every update, 'taskDone' when a task completes and 'gameOver' when the game ends.
import { RESOURCES, TASKS, STATIONS, createInitialState, isOnDeck } from '../shared/contract.js';
import * as B from './balance.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const isAlive = (a) => a.health > 0;

export function initSim(store) {
  // Mutate in place: the view holds a reference to store.state.
  // Cheat mode is a setting, so it survives restarts.
  const reset = () => Object.assign(store.state, createInitialState(), { cheatMode: store.state.cheatMode });
  reset(); // starts in 'menu'

  const findAstronaut = (id) => store.state.astronauts.find((a) => a.id === id);

  store.on('select', ({ id }) => {
    store.state.selectedId = id;
  });

  const canCommand = (astronaut) => store.state.status === 'playing' && astronaut && isAlive(astronaut);

  store.on('assignTask', ({ id, taskId }) => {
    const astronaut = findAstronaut(id);
    if (!canCommand(astronaut) || !TASKS[taskId]) return;
    astronaut.task = taskId;
    astronaut.taskProgress = 0;
    astronaut.target = null;
  });

  store.on('moveTo', ({ id, x, y }) => {
    const astronaut = findAstronaut(id);
    if (!canCommand(astronaut) || !isOnDeck(x, y)) return;
    goIdle(astronaut);
    astronaut.target = { x, y };
  });

  store.on('setCheatMode', ({ on }) => {
    store.state.cheatMode = !!on;
  });

  store.on('start', () => {
    if (store.state.status === 'menu') store.state.status = 'playing';
  });
  store.on('restart', () => {
    const { speed } = store.state; // the chosen game speed survives a restart
    reset();
    store.state.speed = speed;
    store.state.status = 'playing';
  });

  // Game time multiplier, kept to a sane range.
  store.on('setSpeed', ({ speed }) => {
    if (Number.isFinite(speed)) store.state.speed = clamp(speed, 0.25, 4);
  });

  // update() only simulates while 'playing', so pausing freezes everything.
  store.on('pause', () => {
    if (store.state.status === 'playing') store.state.status = 'paused';
  });
  store.on('resume', () => {
    if (store.state.status === 'paused') store.state.status = 'playing';
  });

  return {
    update(realDt) {
      const state = store.state;
      const dt = realDt * state.speed;
      if (state.status === 'playing') {
        if (!state.cheatMode) decayResources(state, dt);
        for (const a of state.astronauts.filter(isAlive)) {
          if (a.target && walkTowards(a, a.target, B.WALK_SPEED * dt)) a.target = null;
          const doneTaskId = updateTask(state, a, dt);
          if (doneTaskId) store.emit('taskDone', { id: a.id, taskId: doneTaskId });
        }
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
    if (!isAlive(a)) {
      goIdle(a);
      a.target = null;
    }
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

// Walk to the task's station, then work on it. taskProgress is 0-1.
// Returns the task id when the task completes this frame.
function updateTask(state, astronaut, dt) {
  const task = TASKS[astronaut.task];
  if (!task) return null;
  if (!walkTowards(astronaut, STATIONS[task.id], B.WALK_SPEED * dt)) return null;

  if (task.id === 'rest') {
    astronaut.energy = clamp(astronaut.energy + B.REST_ENERGY_GAIN * dt, 0, 100);
  } else {
    astronaut.energy = clamp(astronaut.energy - B.WORK_ENERGY_COST * dt, 0, 100);
    if (astronaut.energy === 0) { // exhausted: task abandoned
      goIdle(astronaut);
      return null;
    }
  }

  astronaut.taskProgress += dt / task.duration;
  if (astronaut.taskProgress >= 1) {
    for (const [resource, delta] of Object.entries(task.effect)) {
      state.resources[resource] = clamp(state.resources[resource] + delta, 0, 100);
    }
    goIdle(astronaut);
    return task.id;
  }
  return null;
}

// Move up to `step` meters towards `spot`. Returns true once standing on it.
function walkTowards(astronaut, spot, step) {
  const dx = spot.x - astronaut.x;
  const dy = spot.y - astronaut.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= step) {
    astronaut.x = spot.x;
    astronaut.y = spot.y;
    return true;
  }
  astronaut.x += (dx / dist) * step;
  astronaut.y += (dy / dist) * step;
  return false;
}

// Idle astronauts stay where they are, so the next task's distance depends on the last one.
function goIdle(astronaut) {
  astronaut.task = null;
  astronaut.taskProgress = 0;
}
