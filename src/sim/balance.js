// Tuning knobs for the simulation. All rates are per second.
// Target: a run lasts ~1.5 minutes (landing time was halved from 215 s) with 4 busy astronauts.
// Playtested headlessly with a bot that weighs urgency against walking distance:
// reacting within ~2s wins with margin, ~4s barely wins, ~7s loses.
// Walking is a big cost (crossing the ship takes ~10s), so decay is slower than task output.
// Engine at 0 is an instant loss, so keep engine wear gentler than the other decays.
//
// Doing nothing must always lose. Left alone, the engine (wear d per s) is above
// ENGINE_FAST_THRESHOLD (50) for 50/d s, flying at ENGINE_FAST_MULTIPLIER (M), then at 1x:
//   engine dies at   100/d
//   ship lands at    50/d + LANDING_TIME - 50*M/d
// so the engine dies first exactly when d > 50 * (1 + M) / LANDING_TIME (1.07 with the values below).
// With d = 1.25: engine dies at 80 s, the ship would land at 95.5 s. All rates scale with game
// speed (the sim multiplies dt by state.speed), so this holds at every speed. Checked at the bottom.

// Resource loss per second (resources are 0-100).
export const DECAY = {
  o2: 1.3,
  food: 0.9,
  water: 1.1,
  engine: 1.25, // engine wear (see the idle-loss rule above)
};

// Walking speed in meters per second (the ship is ~36 m long, see STATIONS in contract.js).
export const WALK_SPEED = 3;

// Energy (0-100).
export const WORK_ENERGY_COST = 5;   // per second while doing any task except rest
export const REST_ENERGY_GAIN = 10;  // per second while resting

// Health damage per second to every living astronaut, for EACH resource at 0.
export const EMPTY_RESOURCE_DAMAGE = 4;

// Landing progress: seconds to fill 0 -> 1 at normal speed.
export const LANDING_TIME = 107.5;
// Progress speed multiplier while engine is above ENGINE_FAST_THRESHOLD.
export const ENGINE_FAST_THRESHOLD = 50;
export const ENGINE_FAST_MULTIPLIER = 1.3;

// Guard for future tuning: warn if a crew that does nothing could reach Earth before the engine dies.
if (DECAY.engine <= (50 * (1 + ENGINE_FAST_MULTIPLIER)) / LANDING_TIME) {
  console.warn('balance.js: engine wear is too low, an idle crew would win. See the idle-loss rule at the top.');
}
