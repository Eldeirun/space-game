// Easter egg: the ship's pet alien cat. It wanders the deck on its own (pure decoration: not in
// store.state, no survival needs) and naps between strolls. Clicking it flashes a pixelated
// portrait of the cat (assets/aliencat-pixel.png, made from aliencat.png) for a second.
import { STATIONS, isOnDeck } from '../shared/contract.js';
import { gridSprite, outline, fillEllipse, makeCanvas } from './pixel.js';
import portrait from './assets/aliencat-pixel.png';

const SPEED = 1.2;          // m/s
const POPUP_MS = 1000;

// Side view facing right. a: antenna light, d: dark fur, g: fur, l: light fur, e: eye, p: nose.
const TOP = [
  '...........a..a',
  '...........d..d',
  '..........gg.gg',
  'd.........ggggg',
  'dd........ggegg',
  '.d..gggggggggggp',
  '.dgggggggggggg.',
  '..ggllllllggg..',
];
const LEGS = {
  walkA: ['...g.g....g.g..', '...d.d....d.d..'],
  walkB: ['..g...g..g...g.', '..d...d..d...d.'],
  sit:   ['...gg.....gg...', '...dd.....dd...'],
};
const COLORS = { a: 0xff5ac8, d: 0x3f8a2e, g: 0x6ad84a, l: 0xb8f07a, e: 0x14182e, p: 0xff7eb6 };

// Sprites per pose, facing right and mirrored for left.
const SPRITES = {};
for (const [pose, legs] of Object.entries(LEGS)) {
  const rows = [...TOP, ...legs].map((r) => r.padEnd(16, '.').slice(0, 16));
  const right = outline(gridSprite(rows, COLORS));
  const { canvas: left, ctx } = makeCanvas(right.width, right.height);
  ctx.scale(-1, 1);
  ctx.drawImage(right, -right.width, 0);
  SPRITES[pose] = { right, left };
}

// A random spot on the deck, away from the walls and the stations (so the cat doesn't sit on anyone's work).
function randomSpot() {
  for (;;) {
    const x = -16 + Math.random() * 34, y = -6.5 + Math.random() * 13;
    const clear = Object.values(STATIONS).every((s) => Math.hypot(s.x - x, s.y - y) > 2.2);
    if (isOnDeck(x, y, 1.2) && clear) return { x, y };
  }
}

export function createCat() {
  const pos = randomSpot();
  let target = null, wait = 2, facing = 'right', box = null;

  const popup = document.createElement('div');
  popup.className = 'cat-popup hidden';
  popup.innerHTML = `<img src="${portrait}" alt="">`;
  document.body.appendChild(popup);
  let hideTimer = 0;

  return {
    // Moves only while the game is running (it naps through pauses and menus).
    update(realDt, playing) {
      if (!playing) return;
      if (!target) {
        wait -= realDt;
        if (wait <= 0) target = randomSpot();
        return;
      }
      const dx = target.x - pos.x, dy = target.y - pos.y, d = Math.hypot(dx, dy);
      const step = SPEED * realDt;
      if (d <= step) {
        Object.assign(pos, target);
        target = null;
        wait = 2 + Math.random() * 5;
      } else {
        pos.x += (dx / d) * step;
        pos.y += (dy / d) * step;
      }
      facing = dx + dy >= 0 ? 'right' : 'left'; // screen x grows with plan x + y
    },

    drawable(P, t) {
      const feet = P(pos.x, pos.y);
      const pose = target ? (Math.floor(t * 8) % 2 ? 'walkA' : 'walkB') : 'sit';
      const img = SPRITES[pose][facing];
      const x = Math.round(feet.x - img.width / 2), y = Math.round(feet.y - img.height + 1);
      box = { x, y, w: img.width, h: img.height };
      return {
        depth: feet.y,
        draw: (ctx) => {
          ctx.globalAlpha = 0.35;
          fillEllipse(ctx, feet.x, feet.y, 6, 2, 0x000000);
          ctx.globalAlpha = 1;
          ctx.drawImage(img, x, y);
        },
      };
    },

    // True if a native-pixel point is on the cat (with a little slack, it's small).
    hit(px, py) {
      return !!box && px >= box.x - 3 && px < box.x + box.w + 3 && py >= box.y - 3 && py < box.y + box.h + 3;
    },

    showPortrait() {
      popup.classList.remove('hidden');
      popup.style.animation = 'none';
      void popup.offsetWidth; // restart the pop-in animation
      popup.style.animation = '';
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => popup.classList.add('hidden'), POPUP_MS);
    },
  };
}
