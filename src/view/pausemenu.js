// Pause button, pause menu and the keys that open it. Pausing/resuming is done by the sim
// via the 'pause' / 'resume' events; this file only shows the menu while status is 'paused'.
//   P        toggle pause
//   Esc      deselect the alien, else toggle pause
//   tab away pauses automatically
import { TASKS } from '../shared/contract.js';

// Controls reminder, also shown on the start menu.
export const CONTROLS_HTML = `
  <ul class="controls">
    <li><b>Click</b> an alien to select it</li>
    <li><b>Click</b> a station, or press <b>1-${Object.keys(TASKS).length}</b>, to give it a task</li>
    <li><b>Click</b> the floor to walk there</li>
    <li><b>Esc</b> deselect &middot; <b>P</b> pause</li>
    <li><b>-</b> / <b>+</b> game speed</li>
  </ul>`;

export function createPauseMenu(store) {
  const button = document.createElement('button');
  button.className = 'pause-btn';
  button.title = 'Pause (P / Esc)';
  button.textContent = 'II';
  button.addEventListener('click', () => store.emit('pause'));
  document.body.appendChild(button);

  // Reuses the game-over overlay and card styles.
  const overlay = document.createElement('div');
  overlay.className = 'gameover pause-menu hidden';
  overlay.innerHTML = `
    <div class="card">
      <h1>Paused</h1>
      <div class="menu-buttons">
        <button class="restart" data-action="resume">Resume</button>
        <button class="restart secondary" data-action="restart">Restart</button>
      </div>
      ${CONTROLS_HTML}
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector('[data-action=resume]').addEventListener('click', () => store.emit('resume'));
  overlay.querySelector('[data-action=restart]').addEventListener('click', () => store.emit('restart'));

  const togglePause = () => {
    const { status } = store.state;
    if (status === 'playing') store.emit('pause');
    else if (status === 'paused') store.emit('resume');
  };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'p' || e.key === 'P') togglePause();
    if (e.key === 'Escape') {
      if (store.state.status === 'playing' && store.state.selectedId != null) store.emit('select', { id: null });
      else togglePause();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) store.emit('pause');
  });

  return {
    update(state) {
      overlay.classList.toggle('hidden', state.status !== 'paused');
      button.style.visibility = state.status === 'playing' ? 'visible' : 'hidden';
    },
  };
}
