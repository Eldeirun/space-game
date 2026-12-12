// Shared contract between sim (src/sim) and view (src/view).
// FROZEN: change only when both owners agree, in one small commit (see CONTRIBUTING.md).

// Ship resources, each kept in the range 0-100.
export const RESOURCES = ['o2', 'food', 'water', 'engine'];

// Tasks an astronaut can be assigned.
// duration: seconds to complete.
// effect: resource deltas applied when the task completes.
export const TASKS = {
  repairEngine: { id: 'repairEngine', label: 'Repair Engine', duration: 8, effect: { engine: +20 } },
  makeO2:       { id: 'makeO2',       label: 'Make O2',       duration: 5, effect: { o2: +15 } },
  cookFood:     { id: 'cookFood',     label: 'Cook Food',     duration: 6, effect: { food: +15 } },
  purifyWater:  { id: 'purifyWater',  label: 'Purify Water',  duration: 5, effect: { water: +15 } },
  rest:         { id: 'rest',         label: 'Rest',          duration: 4, effect: {} }, // restores astronaut energy (sim decides how much)
};

// Fresh game state. Sim can call this on 'restart'.
export function createInitialState() {
  const astronaut = (id, name) => ({ id, name, health: 100, energy: 100, task: null, taskProgress: 0 });
  return {
    resources: Object.fromEntries(RESOURCES.map((r) => [r, 100])),
    astronauts: [astronaut(1, 'Nova'), astronaut(2, 'Orion'), astronaut(3, 'Vega')],
    progress: 0,         // 0-1, ship landing progress
    status: 'playing',   // 'playing' | 'won' | 'lost'
    selectedId: null,    // id of the selected astronaut
  };
}

// Events (name -> payload):
//   'select'     { id }               view -> sim: astronaut clicked (id may be null to deselect)
//   'assignTask' { id, taskId }       view -> sim: give astronaut a task (taskId is a key of TASKS)
//   'tick'       (none)               sim -> view: state changed this frame
//   'gameOver'   { status, reason }   sim -> view: status is 'won' or 'lost'
//   'restart'    (none)               view -> sim: start a new game
export function createStore() {
  const listeners = {};
  return {
    state: createInitialState(),
    on(event, fn) {
      (listeners[event] ??= []).push(fn);
      return () => { listeners[event] = listeners[event].filter((f) => f !== fn); };
    },
    emit(event, payload) {
      (listeners[event] ?? []).forEach((fn) => fn(payload));
    },
  };
}
