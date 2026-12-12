// Tuning knobs for the simulation. All rates are per second.
// Target: a run lasts ~3 minutes and is tense but winnable with 4 busy astronauts.

// Crew (contract's createInitialState has 3; sim resets to this list).
export const ASTRONAUT_NAMES = ['Nova', 'Orion', 'Vega', 'Lyra'];

// Resource loss per second (resources are 0-100).
export const DECAY = {
  o2: 1.6,
  food: 1.0,
  water: 1.3,
  engine: 1.4, // engine wear
};

// Energy (0-100).
export const WORK_ENERGY_COST = 5;   // per second while doing any task except rest
export const REST_ENERGY_GAIN = 10;  // per second while resting

// Health damage per second to every living astronaut, for EACH resource at 0.
export const EMPTY_RESOURCE_DAMAGE = 4;

// Landing progress: seconds to fill 0 -> 1 at normal speed.
export const LANDING_TIME = 200;
// Progress speed multiplier while engine is above ENGINE_FAST_THRESHOLD.
export const ENGINE_FAST_THRESHOLD = 50;
export const ENGINE_FAST_MULTIPLIER = 1.3;
