// HTML overlays anchored in the 3D scene:
// - a name tag above each astronaut: mood, current task, task progress, and big health/energy meters
// - a sign under each station; with an astronaut selected, clicking it assigns that task
import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { TASKS, STATIONS } from '../shared/contract.js';
import { TASK_ICONS } from './icons.js';
import { SUIT_COLORS } from './crew.js';
import { toWorld } from './scene.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const level = (v, warn, crit) => (v <= crit ? 'crit' : v <= warn ? 'warn' : 'ok');

function moodFor(a, walking) {
  if (a.health <= 0) return '☠️';
  if (a.health < 30) return '🤕';
  if (a.task === 'rest' && !walking) return '😴';
  if (a.energy < 20) return '🥱';
  if (walking) return '🏃';
  if (a.task) return '😤';
  return '🙂';
}

function taskText(a, walking) {
  const task = TASKS[a.task];
  if (a.health <= 0) return 'lost in space';
  if (!task) return a.energy < 20 ? 'Too tired, needs rest!' : 'Waiting for orders!';
  const label = `${TASK_ICONS[task.id] ?? ''} ${task.id === 'rest' ? 'Resting' : task.label}`;
  return walking ? `→ ${label}` : label;
}

const meterHtml = (cls, icon) =>
  `<div class="meter ${cls}"><span class="m-icon">${icon}</span><div class="m-track"><div class="m-fill"></div></div><span class="m-value"></span></div>`;

export function createLabels(store, crew) {
  const renderer = new CSS2DRenderer();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.className = 'labels-layer';
  document.body.appendChild(renderer.domElement);
  window.addEventListener('resize', () => renderer.setSize(window.innerWidth, window.innerHeight));

  const root = new THREE.Group(); // added to the scene on first render
  const tags = new Map(); // astronaut id -> parts

  function tagFor(a, index) {
    let t = tags.get(a.id);
    if (t) return t;
    const div = document.createElement('div');
    div.className = 'tag';
    div.style.setProperty('--suit', hex(SUIT_COLORS[index % SUIT_COLORS.length]));
    div.innerHTML = `
      <div class="tag-head"><span class="tag-dot"></span><span class="tag-name"></span><span class="tag-mood"></span></div>
      <div class="tag-task"></div>
      <div class="tag-progress"><div></div></div>
      ${meterHtml('hp', '❤️')}
      ${meterHtml('en', '⚡')}
      <div class="tag-alert">!</div>`;
    div.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (store.state.status === 'playing') store.emit('select', { id: a.id });
    });
    const obj = new CSS2DObject(div);
    obj.center.set(0.5, 1); // bottom of the tag sits on the anchor
    root.add(obj);
    const q = (s) => div.querySelector(s);
    const meter = (cls) => ({ el: q(`.${cls}`), fill: q(`.${cls} .m-fill`), value: q(`.${cls} .m-value`) });
    t = { obj, div, name: q('.tag-name'), mood: q('.tag-mood'), task: q('.tag-task'), progress: q('.tag-progress > div'), hp: meter('hp'), en: meter('en') };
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
    const obj = new CSS2DObject(div);
    obj.position.copy(toWorld(STATIONS[taskId], 0.1)).add(new THREE.Vector3(0, 0, 1.9));
    root.add(obj);
    return div;
  });

  return {
    update(state) {
      state.astronauts.forEach((a, i) => {
        const entry = crew.entries.get(a.id);
        if (!entry) return;
        const t = tagFor(a, i);
        const dead = a.health <= 0;
        const spot = STATIONS[a.task];
        const walking = !dead && !!spot && Math.hypot(spot.x - a.x, spot.y - a.y) > 0.05;
        const lying = dead || (a.task === 'rest' && !walking);

        t.obj.position.copy(entry.root.position).add(new THREE.Vector3(0, lying ? 1.6 : 4.1, -0.3));
        t.name.textContent = a.name;
        t.mood.textContent = moodFor(a, walking);
        t.task.textContent = taskText(a, walking);
        t.progress.style.width = `${Math.min(1, a.taskProgress) * 100}%`;
        setMeter(t.hp, a.health, 60, 30);
        setMeter(t.en, a.energy, 40, 20);
        t.div.classList.toggle('selected', state.selectedId === a.id);
        t.div.classList.toggle('dead', dead);
        t.div.classList.toggle('idle', !a.task && !dead);
        t.div.classList.toggle('walking', walking);
        t.div.classList.toggle('working', !!a.task && !walking && !dead);
      });

      // Signs light up as click targets while an astronaut is selected.
      const armed = state.selectedId != null && state.status === 'playing';
      signs.forEach((s) => s.classList.toggle('armed', armed));
    },
    render(scene, camera) {
      if (!root.parent) scene.add(root);
      renderer.render(scene, camera);
    },
  };
}
