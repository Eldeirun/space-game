// Pixel-art interlude before the debrief hologram: a pigeon struts along the alien console and
// pecks a random button three times; the third peck fires up the hologram projector.
// draw(t) renders the scene at t seconds; it returns true once the scene is over.
import { makeCanvas, fillEllipse, hex } from './pixel.js';

const W = 200, H = 112;            // native size, scaled up with crisp pixels
const DESK_TOP = 80, DESK_FRONT = 92;
const FEET_Y = 84;                 // the pigeon walks along the back of the desk
const BUTTON_Y = 88;
const BUTTONS = [0xd6455d, 0xf4c95d, 0x3fa66b, 0x7fd3ff, 0xff7eb6, 0xff8a3d].map((color, k) => ({ x: 30 + k * 28, color }));

// Timeline (seconds).
const WALK = [0.3, 2.3];
const PECKS = [2.4, 2.85, 3.3];    // each peck lasts PECK_LEN
const PECK_LEN = 0.35;
const FIRE = PECKS[2] + PECK_LEN / 2;
const PIGEON_SECONDS = 5;

const C = {
  wall: 0x0d1230, wallLine: 0x161c3a, deskTop: 0x2a3466, deskFront: 0x1f2750, rim: 0x14182e,
  grey: 0x8b93a8, belly: 0xa7aec0, wing: 0x737b92, dark: 0x3a3f55, tail: 0x4e5466,
  neckA: 0x3fa66b, neckB: 0xa58ae8, eye: 0xff8a3d, feet: 0xe8826b, beam: 0x5af0ff,
};

export function createPigeonScene() {
  const { canvas, ctx } = makeCanvas(W, H);
  canvas.className = 'pigeon-canvas';
  const el = document.createElement('div');
  el.className = 'pigeon-scene hidden';
  el.appendChild(canvas);
  document.body.appendChild(el);

  let button = BUTTONS[0];
  const rect = (x, y, w, h, c) => { ctx.fillStyle = hex(c); ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ell = (x, y, rx, ry, c) => fillEllipse(ctx, Math.round(x), Math.round(y), rx, ry, c);

  function drawRoom(t, fired) {
    rect(0, 0, W, DESK_TOP, C.wall);
    for (let x = 12; x < W; x += 36) rect(x, 0, 1, DESK_TOP, C.wallLine);
    // Blinking console lights on the wall.
    for (let i = 0; i < 9; i++) {
      const on = Math.sin(t * 3 + i * 1.7) > 0.2;
      rect(20 + i * 20, 20 + (i % 3) * 6, 3, 2, on ? BUTTONS[i % BUTTONS.length].color : C.wallLine);
    }
    // Desk.
    rect(0, DESK_TOP, W, DESK_FRONT - DESK_TOP, C.deskTop);
    rect(0, DESK_TOP, W, 1, 0x3a4680);
    rect(0, DESK_FRONT, W, H - DESK_FRONT, C.deskFront);
    rect(0, DESK_FRONT, W, 1, C.rim);
    // Buttons, each with a little alien glyph on the desk front.
    BUTTONS.forEach((b, k) => {
      const pressed = fired && b === button;
      ell(b.x, BUTTON_Y + 1, 6, 3, C.rim);
      ell(b.x, BUTTON_Y + (pressed ? 1 : 0), 5, 2, pressed ? 0xffffff : b.color);
      for (let i = 0; i < 9; i++) if ((k * 7 + i * 5) % 3) rect(b.x - 2 + (i % 3) * 2, DESK_FRONT + 6 + Math.floor(i / 3) * 2, 1, 1, 0x4a5590);
    });
  }

  function drawBeam(t) {
    const f = Math.min(1, (t - FIRE) / 0.8); // grows upwards
    const top = BUTTON_Y - f * BUTTON_Y;
    ctx.globalAlpha = 0.35 + Math.sin(t * 40) * 0.1;
    for (let y = Math.floor(top); y < BUTTON_Y; y++) {
      const half = 3 + ((BUTTON_Y - y) / BUTTON_Y) * 40;
      rect(button.x - half, y, half * 2, 1, C.beam);
    }
    ctx.globalAlpha = 1;
    if (t - FIRE < 0.9) { ctx.fillStyle = '#ffffff'; ctx.font = '8px monospace'; ctx.fillText('BZZT!', button.x + 6, BUTTON_Y - 10); }
  }

  // The pigeon, facing right. fwd/down move the head (strut bob and pecks), step alternates the feet.
  function drawPigeon(x, feet, fwd, down, step) {
    rect(x - 12, feet - 9, 6, 3, C.tail);
    rect(x - 13, feet - 9, 2, 2, C.dark);
    ell(x - 2, feet - 7, 8, 4.5, C.grey);
    ell(x - 1, feet - 5, 6, 2.5, C.belly);
    ell(x - 4, feet - 8, 6, 3, C.wing);
    rect(x - 7, feet - 8, 4, 1, C.dark);
    rect(x - 6, feet - 6, 4, 1, C.dark);
    // Legs and feet.
    rect(x - 2, feet - 3 - (step ? 1 : 0), 1, 3 + (step ? 1 : 0), C.feet);
    rect(x + 1, feet - 3 - (step ? 0 : 1), 1, 3 + (step ? 0 : 1), C.feet);
    rect(x - 3, feet - 1, 3, 1, C.feet);
    rect(x, feet - 1, 3, 1, C.feet);
    // Shimmery neck from the chest to the head, then the head.
    const hx = x + 6 + fwd, hy = feet - 14 + down;
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const nx = x + 3 + ((hx - x - 3) * i) / n, ny = feet - 9 + ((hy + 1 - (feet - 9)) * i) / n;
      rect(nx - 1, ny, 3, 2, i % 3 === 1 ? C.neckB : C.neckA);
    }
    ell(hx, hy, 2.5, 2.2, C.grey);
    rect(hx + 1, hy - 1, 1, 1, C.eye);
    rect(hx + 2, hy - 1, 1, 1, 0xe8e8f0);
    rect(hx + 3, hy, 2, 1, C.dark);
  }

  return {
    show() {
      button = BUTTONS[Math.floor(Math.random() * BUTTONS.length)];
      el.classList.remove('hidden');
    },
    hide() { el.classList.add('hidden'); },

    draw(t) {
      const fired = t >= FIRE;
      drawRoom(t, fired);
      if (fired) drawBeam(t);

      const stopX = button.x - 10; // head lands on the button when pecking
      const walk = Math.min(1, Math.max(0, (t - WALK[0]) / (WALK[1] - WALK[0])));
      const x = -20 + (stopX + 20) * walk;
      const walking = walk > 0 && walk < 1;
      const strut = walking && Math.floor(t / 0.12) % 2 === 1;
      let fwd = strut ? 3 : 0, down = 0;
      for (const p of PECKS) {
        const k = (t - p) / PECK_LEN;
        if (k > 0 && k < 1) { down = Math.sin(Math.PI * k) * 15; fwd = 2 + Math.sin(Math.PI * k) * 2; }
      }
      const hop = fired && t - FIRE < 0.4 ? -Math.round(Math.sin(((t - FIRE) / 0.4) * Math.PI) * 4) : 0; // startled
      drawPigeon(x, FEET_Y + hop, fwd, down, walking && Math.floor(t / 0.12) % 2 === 0);
      return t >= PIGEON_SECONDS;
    },
  };
}
