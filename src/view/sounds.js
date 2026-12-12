// Sound effects from /Sounds. Imported through Vite so they are bundled by `npm run build` too.
// - clicking (selecting) a living alien plays a random Chatting_Voice clip
// - finishing a task plays that task's Task_Done clip (rest uses the teleport sound)
import cookDone from '../../Sounds/Task_Done/task_done_cook.wav';
import engineDone from '../../Sounds/Task_Done/task_done_engine.wav';
import o2Done from '../../Sounds/Task_Done/task_done_o2.wav';
import waterDone from '../../Sounds/Task_Done/task_done_water.wav';
import teleport from '../../Sounds/alien_teleport.wav';

const CHATTER = Object.values(import.meta.glob('../../Sounds/Chatting_Voice/*.wav', { eager: true, import: 'default' }));

// Keys match TASKS in contract.js.
const TASK_DONE = {
  repairEngine: engineDone,
  makeO2: o2Done,
  cookFood: cookDone,
  purifyWater: waterDone,
  rest: teleport,
};

const VOLUME = 0.6;

// A fresh Audio per play, so overlapping sounds don't cut each other off.
function play(url) {
  if (!url) return;
  const audio = new Audio(url);
  audio.volume = VOLUME;
  audio.play().catch(() => {}); // the browser may block audio before the first user click
}

export function createSounds(store) {
  store.on('select', ({ id }) => {
    const alien = store.state.astronauts.find((a) => a.id === id);
    if (alien && alien.health > 0) play(CHATTER[Math.floor(Math.random() * CHATTER.length)]);
  });
  store.on('taskDone', ({ taskId }) => play(TASK_DONE[taskId]));
}
