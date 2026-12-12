// Full-screen cutscenes from /Cutscenes, played in a same-origin iframe over the game.
// - intro: once on page load, before the start menu (the start menu waits underneath)
// - good / bad ending: on 'gameOver', before the win / lose card
// Each page signals its own end ('intro:complete' / 'ending:complete'); a Skip button, Enter,
// Space and Escape end it early. While a cutscene is up, its keys don't reach the game.
import introUrl from '../../Cutscenes/intro.html?url';
import goodUrl from '../../Cutscenes/good-ending.html?url';
import badUrl from '../../Cutscenes/pixel_ending_bad_christmas.html?url';

const SCENES = {
  intro: { url: introUrl, doneEvent: 'intro:complete' },
  won: { url: goodUrl, doneEvent: 'ending:complete' },
  lost: { url: badUrl, doneEvent: 'ending:complete' },
};
const SKIP_KEYS = ['Enter', ' ', 'Escape'];

export function createCutscenes(store) {
  const overlay = document.createElement('div');
  overlay.className = 'cutscene hidden';
  overlay.innerHTML = `<iframe title="Cutscene"></iframe><button class="cutscene-skip">Skip &#9656;</button>`;
  document.body.appendChild(overlay);
  const frame = overlay.querySelector('iframe');

  let playing = null; // name of the scene on screen, or null

  function finish() {
    if (!playing) return;
    playing = null;
    overlay.classList.add('hidden');
    frame.removeAttribute('src'); // stop its animation loop
    window.focus();
  }

  function play(name) {
    const scene = SCENES[name];
    playing = name;
    overlay.classList.remove('hidden');
    frame.onload = () => {
      const win = frame.contentWindow;
      win.addEventListener(scene.doneEvent, () => { if (playing === name) finish(); });
      // Keys pressed while the iframe has focus never reach our window, so listen there too.
      win.addEventListener('keydown', (e) => { if (SKIP_KEYS.includes(e.key)) finish(); });
      win.focus();
    };
    frame.src = scene.url;
  }

  overlay.querySelector('.cutscene-skip').addEventListener('click', finish);

  // Capture phase on window runs before the start, pause and game-over key handlers.
  window.addEventListener('keydown', (e) => {
    if (!playing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (SKIP_KEYS.includes(e.key)) finish();
  }, true);

  store.on('gameOver', ({ status }) => play(status === 'won' ? 'won' : 'lost'));

  if (store.state.status === 'menu') play('intro');

  return {
    update(state) {
      // Restart starts play right away; never leave an ending over a running game.
      if (playing && playing !== 'intro' && state.status === 'playing') finish();
    },
  };
}
