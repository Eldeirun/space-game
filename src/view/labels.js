// Floating name tags above each astronaut: current task, task progress, health and energy.
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { TASKS } from '../shared/contract.js';

export function createLabels(store, crew) {
  const renderer = new CSS2DRenderer();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.className = 'labels-layer';
  document.body.appendChild(renderer.domElement);
  window.addEventListener('resize', () => renderer.setSize(window.innerWidth, window.innerHeight));

  const labels = new Map(); // astronaut id -> { obj, parts }

  function labelFor(a, entry) {
    let l = labels.get(a.id);
    if (l) return l;
    const div = document.createElement('div');
    div.className = 'tag';
    div.innerHTML = `
      <div class="tag-name"></div>
      <div class="tag-task"></div>
      <div class="tag-progress"><div></div></div>
      <div class="tag-stats"><div class="hp"><div></div></div><div class="en"><div></div></div></div>`;
    div.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (store.state.status === 'playing') store.emit('select', { id: a.id });
    });
    const obj = new CSS2DObject(div);
    obj.position.set(0, 2.05, 0);
    entry.root.add(obj);
    l = {
      obj,
      div,
      name: div.querySelector('.tag-name'),
      task: div.querySelector('.tag-task'),
      progressWrap: div.querySelector('.tag-progress'),
      progress: div.querySelector('.tag-progress > div'),
      hp: div.querySelector('.hp > div'),
      en: div.querySelector('.en > div'),
    };
    labels.set(a.id, l);
    return l;
  }

  return {
    update(state) {
      for (const a of state.astronauts) {
        const entry = crew.entries.get(a.id);
        if (!entry) continue;
        const l = labelFor(a, entry);
        const dead = a.health <= 0;
        const task = TASKS[a.task];

        l.name.textContent = a.name;
        l.task.textContent = dead ? '☠️ lost in space' : task ? task.label : a.energy < 20 ? '😴 exhausted' : 'idle';
        l.progressWrap.style.visibility = task && !dead ? 'visible' : 'hidden';
        l.progress.style.width = `${Math.min(1, a.taskProgress) * 100}%`;
        l.hp.style.width = `${a.health}%`;
        l.en.style.width = `${a.energy}%`;
        l.div.classList.toggle('selected', state.selectedId === a.id);
        l.div.classList.toggle('dead', dead);
        l.div.classList.toggle('idle', !task && !dead);
        l.obj.position.y = dead || a.task === 'rest' ? 1.1 : 2.05;
      }
    },
    render(scene, camera) {
      renderer.render(scene, camera);
    },
  };
}
