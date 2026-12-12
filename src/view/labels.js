// HTML overlays anchored to the pixel-art scene:
// - a name tag above the selected astronaut: mood, current task, task progress, and big health/energy meters
//   (unselected ones only show a bouncing '!' while idle)
// - a sign under each station; with an astronaut selected, clicking it assigns that task
import { TASKS, STATIONS } from '../shared/contract.js';
import { TASK_ICONS, icon } from './icons.js';
import { CREW_COLORS } from './aliens.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const level = (v, warn, crit) => (v <= crit ? 'crit' : v <= warn ? 'warn' : 'ok');

function moodFor(a, walking) {
  if (a.health <= 0) return icon('skull');
  if (a.health < 30) return icon('hurt');
  if (a.task === 'rest' && !walking) return icon('rest');
  if (a.energy < 20) return icon('tired');
  if (walking) return icon('run');
  if (a.task) return icon('busy');
  return icon('happy');
}

function taskText(a, walking) {
  const task = TASKS[a.task];
  if (a.health <= 0) return 'lost in space';
  if (!task) return walking ? '→ Walking' : a.energy < 20 ? 'Too tired, needs rest!' : 'Waiting for orders!';
  const label = `${TASK_ICONS[task.id] ?? ''} ${task.id === 'rest' ? 'Resting' : task.label}`;
  return walking ? `→ ${label}` : label;
}

const meterHtml = (cls, icon) =>
  `<div class="meter ${cls}"><span class="m-icon">${icon}</span><div class="m-track"><div class="m-fill"></div></div><span class="m-value"></span></div>`;

// innerHTML only when it changes, so icons don't reload every frame.
function setHtml(el, html) {
  if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
}

// Place an element so its anchor point (fraction of its size) sits on screen pixel (x, y).
function place(div, x, y, ax, ay) {
  div.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(${-ax * 100}%, ${-ay * 100}%)`;
}

// view.toScreen(nx, ny): native canvas pixel -> CSS pixel. view.project(x, y, z): plan -> native pixel.
export function createLabels(store, crew, view) {
  const layer = document.createElement('div');
  layer.className = 'labels-layer';
  document.body.appendChild(layer);
  const tags = new Map(); // astronaut id -> parts

  function tagFor(a, index) {
    let t = tags.get(a.id);
    if (t) return t;
    const div = document.createElement('div');
    div.className = 'tag';
    div.style.setProperty('--suit', hex(CREW_COLORS[index % CREW_COLORS.length]));
    div.innerHTML = `
      <div class="tag-head"><span class="tag-dot"></span><span class="tag-name"></span><span class="tag-mood"></span></div>
      <div class="tag-task"></div>
      <div class="tag-progress"><div></div></div>
      ${meterHtml('hp', icon('heart', 1))}
      ${meterHtml('en', icon('bolt', 1))}
      <div class="tag-alert">!</div>`;
    div.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (store.state.status === 'playing') store.emit('select', { id: a.id });
    });
    layer.appendChild(div);
    const q = (s) => div.querySelector(s);
    const meter = (cls) => ({ el: q(`.${cls}`), fill: q(`.${cls} .m-fill`), value: q(`.${cls} .m-value`) });
    t = { div, name: q('.tag-name'), mood: q('.tag-mood'), task: q('.tag-task'), progress: q('.tag-progress > div'), hp: meter('hp'), en: meter('en') };
    tags.set(a.id, t);
    return t;
  }

  function setMeter(m, value, warn, crit) {
    m.fill.style.width = `${value}%`;
    m.value.textContent = Math.round(value);
    m.el.dataset.level = level(value, warn, crit);
  }

  // Station signs, just below each station's floor pad.
  const signs = Object.keys(STATIONS).map((taskId) => {
    const div = document.createElement('div');
    div.className = 'sign';
    div.innerHTML = `<span>${TASK_ICONS[taskId] ?? ''}</span> ${TASKS[taskId].label}`;
    div.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const { selectedId, status } = store.state;
      if (selectedId != null && status === 'playing') store.emit('assignTask', { id: selectedId, taskId });
    });
    layer.appendChild(div);
    return { div, taskId };
  });

  return {
    update(state) {
      state.astronauts.forEach((a, i) => {
        const anchor = crew.anchors.get(a.id);
        if (!anchor) return;
        const t = tagFor(a, i);
        const dead = a.health <= 0;
        const dest = STATIONS[a.task] ?? a.target;
        const walking = !dead && !!dest && Math.hypot(dest.x - a.x, dest.y - a.y) > 0.05;
        const top = view.toScreen(anchor.x, anchor.y);
        place(t.div, top.x, top.y, 0.5, 1);
        t.name.textContent = a.name;
        setHtml(t.mood, moodFor(a, walking));
        setHtml(t.task, taskText(a, walking));
        t.progress.style.width = `${Math.min(1, a.taskProgress) * 100}%`;
        setMeter(t.hp, a.health, 60, 30);
        setMeter(t.en, a.energy, 40, 20);
        t.div.classList.toggle('selected', state.selectedId === a.id);
        t.div.classList.toggle('dead', dead);
        t.div.classList.toggle('idle', !a.task && !walking && !dead);
        t.div.classList.toggle('walking', walking);
        t.div.classList.toggle('working', !!a.task && !walking && !dead);
      });

      // Signs light up as click targets while an astronaut is selected.
      const armed = state.selectedId != null && state.status === 'playing';
      for (const { div, taskId } of signs) {
        div.classList.toggle('armed', armed);
        const s = STATIONS[taskId];
        const p = view.project(s.x, s.y);
        const at = view.toScreen(p.x, p.y + 7);
        place(div, at.x, at.y, 0.5, 0);
      }
    },
  };
}
