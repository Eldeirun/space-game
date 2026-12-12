// Records the current run for the end-of-game debrief: snapshots of the state (for the fast-forward
// replay and the resource graph), the lowest value seen for each stat, and tasks completed.
// Only reads store.state. A new run starts whenever play begins from 'menu', 'won' or 'lost'.
import { RESOURCES } from '../shared/contract.js';

const SAMPLE_EVERY = 0.25; // game seconds between snapshots

export function createRecorder(store) {
  let run = null;
  let lastStatus = null;

  store.on('taskDone', () => { if (run) run.tasksDone++; });

  const snapshot = (state) => ({
    t: run.time,
    progress: state.progress,
    resources: { ...state.resources },
    astronauts: state.astronauts.map((a) => ({ ...a, target: a.target && { ...a.target } })),
  });

  // Keep the lowest value seen for a stat, and whose it was.
  function low(key, value, who) {
    const l = run.lows[key];
    if (!l || value < l.value) run.lows[key] = { value, who };
  }

  return {
    // { frames: [{ t, progress, resources, astronauts }], time, tasksDone, lows: { o2: { value }, health: { value, who }, ... } }
    get run() { return run; },

    // realDt: real seconds since the last frame (game time = realDt * state.speed).
    update(state, realDt) {
      const { status } = state;
      if (status === 'playing' && lastStatus !== 'playing' && lastStatus !== 'paused') {
        run = { frames: [], time: 0, next: 0, tasksDone: 0, lows: {} };
      }
      if (run && status === 'playing') {
        run.time += realDt * state.speed;
        for (const r of RESOURCES) low(r, state.resources[r]);
        for (const a of state.astronauts) {
          low('health', a.health, a.name);
          low('energy', a.energy, a.name);
        }
        if (run.time >= run.next) {
          run.frames.push(snapshot(state));
          run.next += SAMPLE_EVERY;
        }
      }
      if (run && (status === 'won' || status === 'lost') && status !== lastStatus) run.frames.push(snapshot(state));
      lastStatus = status;
    },
  };
}
