// End-of-run sequence, started after the good/bad ending cutscene:
//   1. replay:   the recorded run plays back in fast forward on the normal game screen
//   2. pigeon:   a pigeon pecks a random console button (pigeon.js) ...
//   3. hologram: ... which projects an alien hologram with the run's lowest stats, a line graph of
//      every ship resource over the run, and Play again (emits 'restart').
// Enter / Space / Skip jumps ahead a step; Enter on the hologram plays again.
import { RESOURCES } from '../shared/contract.js';
import { RESOURCE_INFO } from './icons.js';
import { dateFor } from './hud.js';
import { createPigeonScene } from './pigeon.js';
import teleport from '../../Sounds/alien_teleport.wav';

const REPLAY_SECONDS = 8;
const LINE_COLORS = { o2: '#3fa66b', food: '#f4c95d', water: '#7fd3ff', engine: '#d6455d' };
const GLYPHS = '⏃⟟⟒⋏ ⎅⟒⏚⍀⟟⟒⎎ ⌇⌰⟟⏁⟒ ⟟⟟';

const el = (tag, className, html) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (html != null) e.innerHTML = html;
  return e;
};
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createDebrief(store, recorder) {
  let phase = null; // null | 'replay' | 'pigeon' | 'hologram'
  let phaseStart = 0;
  let outcome = { status: 'won', reason: '' };
  store.on('gameOver', (o) => { outcome = o; });

  // Replay overlay: label, progress bar and a skip button over the game screen.
  const replay = el('div', 'replay-overlay hidden', `
    <div class="replay-tag">&#9654;&#9654; FAST FORWARD</div>
    <div class="replay-bar"><div></div></div>
    <button class="cutscene-skip">Skip &#9656;</button>`);
  document.body.appendChild(replay);
  const replayFill = replay.querySelector('.replay-bar > div');

  const pigeon = createPigeonScene();
  const pigeonSkip = el('button', 'cutscene-skip pigeon-skip hidden', 'Skip &#9656;');
  document.body.appendChild(pigeonSkip);

  const holo = el('div', 'hologram hidden', `
    <div class="holo-beam"></div>
    <div class="holo-panel">
      <div class="holo-glyphs">${GLYPHS}</div>
      <div class="holo-sub">Mission debrief</div>
      <h1 class="holo-title"></h1>
      <p class="holo-reason"></p>
      <div class="holo-stats"></div>
      <div class="holo-chart-title">Ship supplies over the run</div>
      <svg class="holo-chart" viewBox="0 0 400 120" preserveAspectRatio="none"></svg>
      <div class="holo-legend"></div>
      <button class="restart holo-btn">Play again</button>
      <div class="restart-hint">or press Enter</div>
    </div>`);
  document.body.appendChild(holo);
  const q = (s) => holo.querySelector(s);

  function go(next) {
    phase = next;
    phaseStart = performance.now();
    replay.classList.toggle('hidden', phase !== 'replay');
    document.body.classList.toggle('replaying', phase === 'replay'); // hides the task panel
    if (phase === 'pigeon') pigeon.show(); else pigeon.hide();
    pigeonSkip.classList.toggle('hidden', phase !== 'pigeon');
    holo.classList.toggle('hidden', phase !== 'hologram');
    if (phase === 'hologram') fillHologram();
  }

  function next() {
    if (phase === 'replay') go('pigeon');
    else if (phase === 'pigeon') go('hologram');
  }

  function fillHologram() {
    const run = recorder.run;
    const won = outcome.status === 'won';
    holo.classList.toggle('lost', !won);
    q('.holo-title').textContent = won ? 'Home for Christmas!' : 'Lost among the stars';
    q('.holo-reason').textContent = outcome.reason ?? '';
    const audio = new Audio(teleport);
    audio.volume = 0.6;
    audio.play().catch(() => {});
    if (!run) return;

    const final = run.frames[run.frames.length - 1];
    const lows = run.lows;
    const stat = (label, value, who) => `<div class="holo-stat"><span>${label}</span><b>${value}</b>${who ? `<i>${who}</i>` : ''}</div>`;
    q('.holo-stats').innerHTML = [
      stat('Flight time', fmtTime(run.time)),
      stat(won ? 'Landed' : 'Reached', final ? dateFor(final.progress) : '-'),
      stat('Tasks done', run.tasksDone),
      stat('Lowest health', Math.round(lows.health?.value ?? 100), lows.health?.who),
      stat('Lowest energy', Math.round(lows.energy?.value ?? 100), lows.energy?.who),
      ...RESOURCES.map((r) => stat(`Lowest ${RESOURCE_INFO[r].label}`, Math.round(lows[r]?.value ?? 100))),
    ].join('');

    // Line graph: one line per resource, 0-100 over the whole run.
    const T = Math.max(run.time, 1e-6);
    const grid = [25, 50, 75].map((v) => `<line class="grid" x1="0" x2="400" y1="${120 - v * 1.2}" y2="${120 - v * 1.2}"/>`).join('');
    const lines = RESOURCES.map((r) => {
      const pts = run.frames.map((f) => `${((f.t / T) * 400).toFixed(1)},${(120 - f.resources[r] * 1.2).toFixed(1)}`).join(' ');
      return `<polyline points="${pts}" stroke="${LINE_COLORS[r]}"/>`;
    }).join('');
    q('.holo-chart').innerHTML = grid + lines;
    q('.holo-legend').innerHTML = RESOURCES.map((r) => `<span><i style="background:${LINE_COLORS[r]}"></i>${RESOURCE_INFO[r].label}</span>`).join('')
      + `<span class="holo-axis">0:00 → ${fmtTime(run.time)}</span>`;
  }

  replay.querySelector('.cutscene-skip').addEventListener('click', next);
  pigeonSkip.addEventListener('click', next);
  const playAgain = () => { go(null); store.emit('restart'); };
  q('.holo-btn').addEventListener('click', playAgain);
  window.addEventListener('keydown', (e) => {
    if (!phase || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    if (phase === 'hologram') playAgain();
    else next();
  });

  return {
    // Called when the ending cutscene is over.
    start() {
      const frames = recorder.run?.frames ?? [];
      go(frames.length > 1 ? 'replay' : 'hologram');
    },

    // The state to draw instead of store.state while the replay runs, else null.
    displayState() {
      if (phase !== 'replay') return null;
      const frames = recorder.run.frames;
      const f = Math.min(1, (performance.now() - phaseStart) / 1000 / REPLAY_SECONDS);
      const frame = frames[Math.round(f * (frames.length - 1))];
      return { ...frame, status: 'replay', selectedId: null, speed: 1, cheatMode: false };
    },

    update() {
      if (!phase) return;
      const t = (performance.now() - phaseStart) / 1000;
      if (phase === 'replay') {
        replayFill.style.width = `${Math.min(1, t / REPLAY_SECONDS) * 100}%`;
        if (t >= REPLAY_SECONDS) go('pigeon');
      } else if (phase === 'pigeon' && pigeon.draw(t)) go('hologram');
    },
  };
}

