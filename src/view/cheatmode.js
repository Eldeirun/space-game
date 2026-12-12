// Cheat mode toggle button (top right, next to pause). The sim stops resource decay while it's on.
export function createCheatToggle(store) {
  const button = document.createElement('button');
  button.className = 'cheat-btn';
  button.title = 'Cheat mode: resources do not deplete';
  button.addEventListener('click', () => store.emit('setCheatMode', { on: !store.state.cheatMode }));
  document.body.appendChild(button);

  let shown = null;
  return {
    update(state) {
      button.style.visibility = state.status === 'playing' || state.status === 'paused' ? 'visible' : 'hidden';
      if (shown === state.cheatMode) return;
      shown = state.cheatMode;
      button.textContent = `Cheat: ${shown ? 'ON' : 'OFF'}`;
      button.classList.toggle('on', shown);
    },
  };
}
