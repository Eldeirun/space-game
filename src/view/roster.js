// Crew roster (left side, under the supplies): one row per alien with its color, name, what it's
// doing and small health/energy bars. Clicking a row selects that alien, which is the reliable way
// to pick one when several stand on the same spot. Tab / Shift+Tab cycle through living aliens.
import { TASKS, STATIONS } from '../shared/contract.js';
import { TASK_ICONS, icon } from './icons.js';

function doing(a) {
  if (a.health <= 0) return `${icon('skull', 1)} Lost`;
  const dest = STATIONS[a.task] ?? a.target;
  const walking = !!dest && Math.hypot(dest.x - a.x, dest.y - a.y) > 0.05;
  const task = TASKS[a.task];
  if (task) return `${walking ? '→ ' : ''}${TASK_ICONS[task.id] ?? ''} ${task.id === 'rest' ? 'Resting' : task.label}`;
  return walking ? '→ Walking' : 'Idle!';
}

export function createRoster(store, crewColor) {
  const panel = document.createElement('div');
  panel.className = 'panel roster';
  panel.innerHTML = '<h2>Crew</h2>';
  document.body.querySelector('.hud').appendChild(panel);

  const rows = new Map(); // astronaut id -> parts
  function rowFor(a, index) {
    let r = rows.get(a.id);
    if (r) return r;
    const row = document.createElement('button');
    row.className = 'roster-row';
    row.innerHTML = `
      <span class="r-dot" style="background:${crewColor(index)}"></span>
      <span class="r-name">${a.name}</span>
      <span class="r-doing"></span>
      <span class="r-bars"><span class="r-bar hp"><span></span></span><span class="r-bar en"><span></span></span></span>`;
    row.addEventListener('click', () => {
      const alien = store.state.astronauts.find((x) => x.id === a.id);
      if (store.state.status === 'playing' && alien?.health > 0) store.emit('select', { id: a.id });
    });
    panel.appendChild(row);
    const q = (s) => row.querySelector(s);
    r = { row, doing: q('.r-doing'), hp: q('.hp > span'), en: q('.en > span'), html: '' };
    rows.set(a.id, r);
    return r;
  }

  window.addEventListener('keydown', (e) => {
    const { status, astronauts, selectedId } = store.state;
    if (e.key !== 'Tab' || status !== 'playing') return;
    e.preventDefault();
    const alive = astronauts.filter((a) => a.health > 0);
    if (!alive.length) return;
    const i = alive.findIndex((a) => a.id === selectedId);
    const next = i < 0 ? (e.shiftKey ? alive.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + alive.length) % alive.length;
    store.emit('select', { id: alive[next].id });
  });

  return {
    update(state) {
      state.astronauts.forEach((a, i) => {
        const r = rowFor(a, i);
        const html = doing(a);
        if (html !== r.html) { r.html = html; r.doing.innerHTML = html; } // don't reload icons every frame
        r.hp.style.width = `${a.health}%`;
        r.en.style.width = `${a.energy}%`;
        r.row.classList.toggle('selected', state.selectedId === a.id);
        r.row.classList.toggle('dead', a.health <= 0);
        r.row.classList.toggle('idle', a.health > 0 && html === 'Idle!');
        r.row.disabled = a.health <= 0;
      });
    },
  };
}
