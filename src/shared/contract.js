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

// Ship floor plan, seen from above. Units are meters; x runs from the engine (-x, rear)
// to the nose (+x), y runs across the ship. The ship spans about x -18..18, y -7..7.
// The view maps (x, y) to world (x, z).
// Where an astronaut must stand to do each task (keys match TASKS).
export const STATIONS = {
  repairEngine: { x: -15, y: 0 },
  makeO2:       { x: -1,  y: 5 },
  purifyWater:  { x: 5,   y: -5 },
  cookFood:     { x: 10,  y: 5 },
  rest:         { x: 15,  y: 0 },
};

// Hull outline (counter-clockwise, nose pointing +x). The deck is the convex area inside it.
export const SHIP_OUTLINE = [[-18, -5.5], [-16, -7.5], [10, -7.5], [16, -5], [20, -1.5], [20, 1.5], [16, 5], [10, 7.5], [-16, 7.5], [-18, 5.5]]
  .map(([x, y]) => ({ x, y }));

// True if (x, y) is on the deck, at least `margin` meters away from the hull walls.
export function isOnDeck(x, y, margin = 0.8) {
  return SHIP_OUTLINE.every((a, i) => {
    const b = SHIP_OUTLINE[(i + 1) % SHIP_OUTLINE.length];
    const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    return cross / Math.hypot(b.x - a.x, b.y - a.y) >= margin;
  });
}

// Fresh game state. Sim can call this on 'restart'.
export function createInitialState() {
  // x, y: position on the floor plan. An astronaut walks to its task's station before work starts.
  // target: { x, y } spot it is walking to without a task (from 'moveTo'), else null.
  const astronaut = (id, name, x, y) => ({ id, name, health: 100, energy: 100, task: null, taskProgress: 0, x, y, target: null });
  return {
    resources: Object.fromEntries(RESOURCES.map((r) => [r, 100])),
    astronauts: [
      astronaut(1, 'Nova', -2, -1.5),
      astronaut(2, 'Orion', 2, -1.5),
      astronaut(3, 'Vega', -2, 1.5),
      astronaut(4, 'Lyra', 2, 1.5),
    ],
    progress: 0,         // 0-1, ship landing progress
    status: 'menu',      // 'menu' (intro cutscene, before play) | 'playing' | 'paused' | 'won' | 'lost'; sim only advances while 'playing'
    selectedId: null,    // id of the selected astronaut
    speed: 1,            // game time multiplier (1 = normal); sim scales dt by it
    cheatMode: false,    // true: resources don't deplete
  };
}

// Events (name -> payload):
//   'select'     { id }               view -> sim: astronaut clicked (id may be null to deselect)
//   'assignTask' { id, taskId }       view -> sim: give astronaut a task (taskId is a key of TASKS)
//   'moveTo'     { id, x, y }         view -> sim: walk there without a task (ignored unless isOnDeck)
//   'setCheatMode' { on }             view -> sim: turn cheat mode on/off
//   'tick'       (none)               sim -> view: state changed this frame
//   'taskDone'   { id, taskId }       sim -> view: an astronaut finished a task (not when it was abandoned)
//   'gameOver'   { status, reason }   sim -> view: status is 'won' or 'lost'
//   'start'      (none)               view -> sim: leave 'menu' and begin playing (after the intro)
//   'restart'    (none)               view -> sim: start a new game right away (skips the menu)
//   'pause'      (none)               view -> sim: freeze the game (only while 'playing')
//   'resume'     (none)               view -> sim: continue a paused game
//   'setSpeed'   { speed }            view -> sim: set the game time multiplier (e.g. 0.5, 1, 2, 3)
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
