// Full-screen cutscenes from /Cutscenes, played in a same-origin iframe over the game.
// - intro: once on page load; when it ends (or is skipped) the game starts ('start').
//   A "Play" splash comes first: browsers only allow sound after the player clicks or presses a key.
// - good / bad ending: on 'gameOver'; when it ends, onEndingDone() runs (the debrief)
// Each page signals its own end ('intro:complete' / 'ending:complete'); a Skip button, Enter,
// Space and Escape end it early. While a cutscene is up, its keys don't reach the game.
// Sound effects from /Sounds are cued here, timed to each cutscene's own timeline (seconds).
import introUrl from '../../Cutscenes/intro.html?url';
import goodUrl from '../../Cutscenes/good-ending.html?url';
import badUrl from '../../Cutscenes/pixel_ending_bad_christmas.html?url';
import hum from '../../Sounds/ufo_hum_loop.wav';
import laser from '../../Sounds/alien_laser.wav';
import hurt from '../../Sounds/alien_hurt.wav';
import death from '../../Sounds/alien_death.wav';
import teleport from '../../Sounds/alien_teleport.wav';
import chatter from '../../Sounds/Chatting_Voice/alien_chatter.wav';
import giggle from '../../Sounds/Chatting_Voice/alien_awkward_giggle.wav';
import question from '../../Sounds/Chatting_Voice/alien_awkward_question.wav';
import stammer from '../../Sounds/Chatting_Voice/alien_awkward_stammer.wav';
import engine from '../../Sounds/Task_Done/task_done_engine.wav';
import chime from '../../Sounds/Task_Done/task_done_o2.wav';
import { icon } from './icons.js';

// Cue: [start second, sound, options]. `until` makes the sound loop until that second.
const SCENES = {
  intro: {
    url: introUrl, doneEvent: 'intro:complete',
    cues: [
      [0.4, chatter, { volume: 0.4 }],   // dinner table chatter
      [2.85, teleport],                  // the letter pops out of the mail tube
      [3.75, question],                  // everyone jumps: "!"
      [9.5, giggle],                     // reading the scribbly invitation
      [15.2, chatter],                   // excitement, boarding
      [17.6, engine],                    // lift-off
      [17.6, hum, { until: 24, volume: 0.35 }],
      [24, hurt],                        // crash into Santa's sleigh
      [24.1, laser],
      [26.9, stammer],                   // MAYDAY! MAYDAY!
    ],
  },
  won: {
    url: goodUrl, doneEvent: 'ending:complete',
    cues: [
      [0, hum, { until: 10.8, volume: 0.35 }], // approach and landing
      [4, engine],                       // re-entry
      [10.6, teleport],                  // touchdown
      [16, stammer],                     // "WELCOME TRAVELERS."
      [24, teleport],                    // the crew steps out
      [26.6, question],                  // "WHERE ARE THE HUMANS?"
      [30.4, giggle],                    // "WE ARE THE HUMANS."
      [32.8, chime],                     // THE END
    ],
  },
  lost: {
    url: badUrl, doneEvent: 'ending:complete',
    cues: [
      [0, hum, { until: 13.1, volume: 0.35 }], // approach, then sputtering over the city
      [5.3, hurt],                       // hit during re-entry: WARNING
      [12.4, laser],                     // TWANG: the elf kid's slingshot
      [13.1, hurt],                      // CLONK
      [16.2, death],                     // the crash
      [23.5, stammer],                   // a weak sign of life from the wreck
    ],
  },
};
const SKIP_KEYS = ['Enter', ' ', 'Escape'];
const VOLUME = 0.6;

export function createCutscenes(store, { onEndingDone } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'cutscene hidden';
  overlay.innerHTML = `
    <iframe title="Cutscene"></iframe>
    <div class="cutscene-gate">
      <div class="go-emoji">${['planet', 'engine', 'tree'].map((n) => icon(n, 4)).join('')}</div>
      <button class="restart">Play</button>
      <div class="restart-hint">or press Enter &middot; sound on</div>
    </div>
    <button class="cutscene-skip">Skip &#9656;</button>`;
  document.body.appendChild(overlay);
  const frame = overlay.querySelector('iframe');
  const gate = overlay.querySelector('.cutscene-gate');

  let playing = null; // name of the scene on screen (or 'gate' while waiting to play the intro), or null
  let timers = [], sounds = [];

  function stopSounds() {
    timers.forEach(clearTimeout);
    sounds.forEach((a) => a.pause());
    timers = []; sounds = [];
  }

  function sound(url, { volume = 1, until } = {}, at = 0) {
    const audio = new Audio(url);
    audio.volume = VOLUME * volume;
    audio.loop = until != null;
    audio.play().catch(() => {}); // blocked if the player hasn't interacted yet
    sounds.push(audio);
    if (until != null) timers.push(setTimeout(() => audio.pause(), (until - at) * 1000));
  }

  function finish() {
    if (!playing) return;
    const name = playing;
    playing = null;
    stopSounds();
    overlay.classList.add('hidden');
    frame.removeAttribute('src'); // stop its animation loop
    window.focus();
    if (name === 'intro' || name === 'gate') store.emit('start');
    else if (store.state.status === 'won' || store.state.status === 'lost') onEndingDone?.();
  }

  function play(name) {
    const scene = SCENES[name];
    stopSounds();
    playing = name;
    gate.classList.add('hidden');
    overlay.classList.remove('hidden');
    frame.onload = () => {
      const win = frame.contentWindow;
      win.addEventListener(scene.doneEvent, () => { if (playing === name) finish(); });
      // Keys pressed while the iframe has focus never reach our window, so listen there too.
      win.addEventListener('keydown', (e) => { if (SKIP_KEYS.includes(e.key)) finish(); });
      win.focus();
      // The page's clock starts on its first frame, right after load.
      for (const [at, url, opts] of scene.cues) timers.push(setTimeout(() => sound(url, opts, at), at * 1000));
    };
    frame.src = scene.url;
  }

  function showGate() {
    playing = 'gate';
    overlay.classList.remove('hidden');
    gate.classList.remove('hidden');
  }

  overlay.querySelector('.cutscene-skip').addEventListener('click', finish);
  gate.querySelector('.restart').addEventListener('click', () => play('intro'));

  // Capture phase on window runs before the start, pause and game-over key handlers.
  window.addEventListener('keydown', (e) => {
    if (!playing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (playing === 'gate' && (e.key === 'Enter' || e.key === ' ')) play('intro');
    else if (SKIP_KEYS.includes(e.key)) finish();
  }, true);

  store.on('gameOver', ({ status }) => play(status === 'won' ? 'won' : 'lost'));

  if (store.state.status === 'menu') showGate();

  return {
    update(state) {
      // Restart starts play right away; never leave an ending over a running game.
      if (playing && playing !== 'intro' && playing !== 'gate' && state.status === 'playing') finish();
    },
  };
}
