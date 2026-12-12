// Game speed buttons (top right, next to pause). Emits 'setSpeed'; the sim scales time by state.speed.
//   -        slower
//   + or =   faster
const SPEEDS = [0.5, 1, 2, 3];
const label = (s) => (s === 0.5 ? '½x' : `${s}x`);

export function createSpeedControl(store) {
  const bar = document.createElement('div');
  bar.className = 'speed-bar';
  bar.title = 'Game speed (- / +)';
  const buttons = SPEEDS.map((speed) => {
    const b = document.createElement('button');
    b.className = 'speed-btn';
    b.textContent = label(speed);
    b.addEventListener('click', () => store.emit('setSpeed', { speed }));
    bar.appendChild(b);
    return b;
  });
  document.body.appendChild(bar);

  const step = (dir) => {
    const i = SPEEDS.indexOf(store.state.speed);
    const next = SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, (i < 0 ? 1 : i) + dir))];
    store.emit('setSpeed', { speed: next });
  };
  window.addEventListener('keydown', (e) => {
    const { status } = store.state;
    if (status !== 'playing' && status !== 'paused') return;
    if (e.key === '-' || e.key === '_') step(-1);
    if (e.key === '+' || e.key === '=') step(1);
  });

  return {
    update(state) {
      const show = state.status === 'playing' || state.status === 'paused';
      bar.style.visibility = show ? 'visible' : 'hidden';
      buttons.forEach((b, i) => b.classList.toggle('active', SPEEDS[i] === state.speed));
    },
  };
}
