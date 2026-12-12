// Win / lose screen. Shown on 'gameOver'; Restart emits 'restart'.
import { dateFor } from './hud.js';

export function createGameOver(store) {
  const overlay = document.createElement('div');
  overlay.className = 'gameover hidden';
  overlay.innerHTML = `
    <div class="snow"></div>
    <div class="card">
      <div class="go-emoji"></div>
      <h1></h1>
      <p class="reason"></p>
      <p class="summary"></p>
      <button class="restart">Play again</button>
      <div class="restart-hint">or press Enter</div>
    </div>`;
  document.body.appendChild(overlay);

  const snow = overlay.querySelector('.snow');
  for (let i = 0; i < 60; i++) {
    const f = document.createElement('span');
    f.textContent = i % 3 ? '•' : '❄';
    f.style.left = `${Math.random() * 100}%`;
    f.style.animationDuration = `${5 + Math.random() * 6}s`;
    f.style.animationDelay = `${-Math.random() * 10}s`;
    f.style.fontSize = `${8 + Math.random() * 14}px`;
    snow.appendChild(f);
  }

  const q = (s) => overlay.querySelector(s);
  const restart = () => store.emit('restart');
  q('.restart').addEventListener('click', restart);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && store.state.status !== 'playing') restart();
  });

  store.on('gameOver', ({ status, reason }) => {
    const state = store.state;
    const won = status === 'won';
    const alive = state.astronauts.filter((a) => a.health > 0).length;
    overlay.classList.toggle('won', won);
    overlay.classList.toggle('lost', !won);
    q('.go-emoji').textContent = won ? '🎄🚀🎁' : '🌌💫🥶';
    q('h1').textContent = won ? 'Home for Christmas!' : 'Lost among the stars';
    q('.reason').textContent = reason ?? '';
    q('.summary').textContent = won
      ? `${alive} of ${state.astronauts.length} astronauts made it down before Dec 24.`
      : `The voyage ended on ${dateFor(state.progress)}, ${Math.round(state.progress * 100)}% of the way home.`;
    overlay.classList.remove('hidden');
  });

  return {
    update(state) {
      if (state.status === 'playing') overlay.classList.add('hidden');
    },
  };
}
