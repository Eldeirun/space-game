// Simulation (owned by Person A). Reads/writes store.state, listens to view events.
// TODO: handle 'select', 'assignTask', 'restart'; drain resources, advance tasks and progress,
// emit 'tick' each frame and 'gameOver' when status changes.

export function initSim(store) {
  return {
    update(dt) {},
  };
}
