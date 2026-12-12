// HTML overlays anchored to the pixel-art scene:
// - above each alien: a small bubble that only appears when something is wrong
//   (broken heart: low health, lightning bolt: needs rest), plus a thin task progress bar while working
// - a sign under each station; with an astronaut selected, clicking it assigns that task
import { TASKS, STATIONS } from '../shared/contract.js';
import { TASK_ICONS, icon } from './icons.js';

const LOW_HEALTH = 35;
const LOW_ENERGY = 25;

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

  function tagFor(a) {
    let t = tags.get(a.id);
    if (t) return t;
    const div = document.createElement('div');
    div.className = 'status';
    div.innerHTML = '<div class="status-icons"></div><div class="status-progress"><div></div></div>';
    layer.appendChild(div);
    t = { div, icons: div.querySelector('.status-icons'), progress: div.querySelector('.status-progress > div') };
    tags.set(a.id, t);
    return t;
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
      state.astronauts.forEach((a) => {
        const anchor = crew.anchors.get(a.id);
        if (!anchor) return;
        const t = tagFor(a);
        const dead = a.health <= 0;
        const dest = STATIONS[a.task] ?? a.target; // a task's station, or a floor spot from 'moveTo'
        const walking = !dead && !!dest && Math.hypot(dest.x - a.x, dest.y - a.y) > 0.05;
        const working = !dead && !!a.task && !walking;
        const icons = [];
        if (!dead && a.health < LOW_HEALTH) icons.push(icon('broken'));
        if (!dead && a.energy < LOW_ENERGY && a.task !== 'rest') icons.push(icon('bolt'));
        setHtml(t.icons, icons.join(''));
        t.div.classList.toggle('alert', icons.length > 0);
        t.div.classList.toggle('working', working && a.task !== 'rest');
        t.progress.style.width = `${Math.min(1, a.taskProgress) * 100}%`;
        const top = view.toScreen(anchor.x, anchor.y);
        place(t.div, top.x, top.y - 4, 0.5, 1);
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
