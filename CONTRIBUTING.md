# Contributing

Game jam demo: astronauts stranded in a spaceship must survive until it lands before Dec 24.
The player clicks astronauts and assigns tasks to manage resources (O2, food, water, engine).

Stack: Vite + vanilla JavaScript + three.js. Run `npm install`, then `npm run dev`.

## Layout

| Path                     | What                                                        | Owner              |
| ------------------------ | ----------------------------------------------------------- | ------------------ |
| `index.html`, `main.js`  | Boot: create store, init sim + view, run the frame loop     | Frozen             |
| `src/shared/contract.js` | Resources, tasks, state shape, event store                  | Frozen (shared)    |
| `src/sim/`               | Game logic: resource drain, tasks, landing progress, win/lose | Person A         |
| `src/view/`, styles      | three.js scene, UI, input                                   | Person B           |

## How the pieces talk

- Both sides get the same `store` from `createStore()` in `contract.js`.
- `store.state` is the single source of truth. **Only sim mutates it**; view reads it.
- View reports user input with `store.emit('select' | 'assignTask' | 'restart', ...)`.
- Sim emits `'tick'` after updating and `'gameOver'` when the game ends.
- Positions are top-down floor-plan coordinates (`STATIONS`, astronaut `x, y`). The sim walks
  astronauts to their task's station before work starts; the view only draws them there.
- Each frame `main.js` calls `sim.update(dt)` (dt in seconds) then `view.render()`.
- Sim and view never import each other; they only import `src/shared/contract.js`.

## Rules

- Stay inside your own folder. Don't edit the other person's files.
- `contract.js` is frozen. Changes must be agreed by both people and made in one small, separate commit.
- `main.js` and `index.html` are frozen after the scaffold.
- Commit often with descriptive messages.
