// HTML overlay: resource bars, landing progress and the task menu for the selected astronaut.
// Reads store.state; user input is reported with store.emit only.
import { RESOURCES, TASKS } from '../shared/contract.js';
import { RESOURCE_INFO, TASK_ICONS, icon } from './icons.js';

const el = (tag, className, text) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
};

// Days of December the trip spans: progress 0 -> Dec 1, progress 1 -> Dec 24.
export const dateFor = (progress) => `Dec ${1 + Math.floor(progress * 23)}`;

function effectText(task) {
  const parts = Object.entries(task.effect).map(([r, d]) => `${d > 0 ? '+' : ''}${d} ${RESOURCE_INFO[r]?.label ?? r}`);
  return parts.length ? parts.join(', ') : '+ energy';
}

export function createHud(store, suitColor) {
  const root = el('div', 'hud');
  document.body.appendChild(root);

  // Resources (top left).
  const resPanel = el('div', 'panel resources');
  resPanel.appendChild(el('h2', null, 'Ship Supplies'));
  const bars = {};
  for (const r of RESOURCES) {
    const row = el('div', 'res-row');
    const fill = el('div', 'fill');
    const track = el('div', 'track');
    track.appendChild(fill);
    const value = el('span', 'value');
    const ic = el('span', 'icon');
    ic.innerHTML = RESOURCE_INFO[r].icon;
    row.append(ic, el('span', 'label', RESOURCE_INFO[r].label), track, value);
    row.dataset.res = r;
    resPanel.appendChild(row);
    bars[r] = { row, fill, value };
  }
  root.appendChild(resPanel);

  // Landing progress (top centre).
  const landPanel = el('div', 'panel landing');
  const landHead = el('div', 'land-head');
  const today = el('span', 'today');
  const landTitle = el('span', 'land-title');
  landTitle.innerHTML = `${icon('planet')} Landing`;
  landHead.append(landTitle, today);
  const landTrack = el('div', 'land-track');
  const landFill = el('div', 'land-fill');
  const ship = el('div', 'land-ship');
  ship.innerHTML = icon('engine');
  landTrack.append(landFill, ship);
  const landFoot = el('div', 'land-foot');
  const goal = el('span', 'goal');
  goal.innerHTML = `${icon('tree')} Dec 24`;
  landFoot.append(el('span', null, 'Dec 1'), goal);
  landPanel.append(landHead, landTrack, landFoot);
  root.appendChild(landPanel);

  // Task menu (bottom).
  const taskPanel = el('div', 'panel tasks');
  const who = el('div', 'who');
  const hint = el('div', 'hint', 'Click an alien, then a station or a button below');
  const buttons = el('div', 'task-buttons');
  const taskButtons = {};
  Object.values(TASKS).forEach((task, i) => {
    const b = el('button', 'task-btn');
    b.innerHTML = `<span class="t-icon">${TASK_ICONS[task.id] ?? ''}</span><span class="t-label">${task.label}</span><span class="t-meta">${task.duration}s · ${effectText(task)}</span><kbd>${i + 1}</kbd>`;
    b.addEventListener('click', () => assign(task.id));
    buttons.appendChild(b);
    taskButtons[task.id] = b;
  });
  taskPanel.append(who, hint, buttons);
  root.appendChild(taskPanel);

  function assign(taskId) {
    const { selectedId, status } = store.state;
    if (selectedId == null || status !== 'playing') return;
    store.emit('assignTask', { id: selectedId, taskId });
  }

  // Keyboard: number keys assign tasks to the selected astronaut, Esc deselects.
  const taskIds = Object.keys(TASKS);
  window.addEventListener('keydown', (e) => {
    const n = Number(e.key);
    if (n >= 1 && n <= taskIds.length) assign(taskIds[n - 1]);
    if (e.key === 'Escape' && store.state.status === 'playing') store.emit('select', { id: null });
  });

  let lastWhoKey = '';

  return {
    update(state) {
      for (const r of RESOURCES) {
        const v = state.resources[r];
        const b = bars[r];
        b.fill.style.width = `${v}%`;
        b.value.textContent = Math.round(v);
        b.row.classList.toggle('low', v < 25);
      }

      const pct = state.progress * 100;
      landFill.style.width = `${pct}%`;
      ship.style.left = `${pct}%`;
      today.textContent = dateFor(state.progress);

      const a = state.astronauts.find((x) => x.id === state.selectedId);
      const playing = state.status === 'playing';
      taskPanel.classList.toggle('has-selection', !!a);
      hint.style.display = a ? 'none' : '';
      buttons.style.display = a ? '' : 'none';
      if (!a) return;

      const dead = a.health <= 0;
      const index = state.astronauts.indexOf(a);
      const whoKey = `${a.id}|${Math.round(a.health)}|${Math.round(a.energy)}|${dead}`;
      if (whoKey !== lastWhoKey) {
        lastWhoKey = whoKey;
        who.innerHTML = '';
        const dot = el('span', 'dot');
        dot.style.background = suitColor(index);
        const stat = el('span', 'stat');
        stat.innerHTML = dead ? `${icon('skull')} lost` : `${icon('heart')} ${Math.round(a.health)} ${icon('bolt')} ${Math.round(a.energy)}`;
        who.append(dot, el('strong', null, a.name), stat);
      }
      for (const [id, b] of Object.entries(taskButtons)) {
        b.disabled = dead || !playing;
        b.classList.toggle('active', a.task === id);
      }
    },
  };
}
