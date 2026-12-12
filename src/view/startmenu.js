// Title screen shown while status is 'menu'. Start (button, Enter or Space) emits 'start'.
import { icon } from './icons.js';
import { CONTROLS_HTML } from './pausemenu.js';

export function createStartMenu(store) {
  // Reuses the game-over overlay and card styles.
  const overlay = document.createElement('div');
  overlay.className = 'gameover start-menu hidden';
  overlay.innerHTML = `
    <div class="card">
      <div class="go-emoji">${['planet', 'engine', 'tree'].map((n) => icon(n, 4)).join('')}</div>
      <h1>Home by Christmas</h1>
      <p class="summary">Keep your alien crew alive until the ship lands on Dec&nbsp;24.</p>
      <button class="restart">Start</button>
      <div class="restart-hint">or press Enter</div>
      ${CONTROLS_HTML}
    </div>`;
  document.body.appendChild(overlay);

  const start = () => store.emit('start');
  overlay.querySelector('.restart').addEventListener('click', start);
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && store.state.status === 'menu') {
      e.preventDefault();
      start();
    }
  });

  return {
    update(state) {
      overlay.classList.toggle('hidden', state.status !== 'menu');
    },
  };
}
