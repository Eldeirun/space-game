// Pixel-art icons shared by the HUD, name tags, station signs and end screens.
// Each icon is a 9x9 character grid, turned into an <img> HTML string at a whole-number zoom.
import { gridSprite } from './pixel.js';

const COLORS = {
  k: '#14182e', w: '#f5f1e8', s: '#a9b0d6', S: '#5c6386',
  r: '#d6455d', R: '#9c2a44', y: '#f4c95d', Y: '#b88b2a', n: '#8a5a3b',
  g: '#7ed957', G: '#3fa66b', b: '#7fd3ff', B: '#3b7dd8', o: '#ff8a3d',
};

const GRIDS = {
  o2: ['..kkkkk..', '.kbbbbbk.', 'kbwwbbbbk', 'kbwbbbbbk', 'kbbbbbbbk', 'kbbbbbbBk', 'kbbbbbBBk', '.kbBBBBk.', '..kkkkk..'],
  food: ['..kkkkk..', '.kyyyyyk.', 'kyynyyyyk', 'kyyyyynyk', 'kynyyyyyk', 'kyyyynyyk', 'kyyyyyyYk', '.kYnYYYk.', '..kkkkk..'],
  water: ['....k....', '...kbk...', '...kbk...', '..kbbbk..', '.kbwbbbk.', '.kbwbbbk.', '.kbbbbBk.', '..kBBBk..', '...kkk...'],
  engine: ['....k....', '...kwk...', '..kwwwk..', '..kwbwk..', '..kwwwk..', '.krwwwrk.', '.krkkkrk.', '...kok...', '...kyk...'],
  heat: ['....k....', '...kok...', '..kookk..', '..koookk.', '.kooyook.', '.koyyyok.', 'koyywyyok', '.koyyyok.', '..kkkkk..'],
  wrench: ['.....kkk.', '....ksksk', '....kskk.', '...ksssk.', '..ksssk..', '.ksssk...', 'ksssk....', 'kSSk.....', '.kk......'],
  rest: ['..kkkk...', '.kyyyk...', 'kyyyk....', 'kyyk..kk.', 'kyyk..kbk', 'kyyyk..k.', '.kyyykkyk', '..kyyyyk.', '...kkkk..'],
  heart: ['.kk...kk.', 'krrk.krrk', 'krwrkrrrk', 'krrrrrrrk', 'krrrrrrRk', '.krrrrRk.', '..krrRk..', '...kRk...', '....k....'],
  bolt: ['.....kkk.', '....kyyk.', '...kyyk..', '..kyyykk.', '.kyyyyyyk', '.kkkyyyk.', '...kyyk..', '..kyyk...', '..kkk....'],
  happy: ['..kkkkk..', '.kgggggk.', 'kgggggggk', 'kgkgggkgk', 'kgggggggk', 'kgkgggkgk', 'kggkkkggk', '.kgggggk.', '..kkkkk..'],
  hurt: ['..kkkkk..', '.kgwwggk.', 'kggwwgggk', 'kgkgggkgk', 'kgggggggk', 'kggkkkggk', 'kgkgggkgk', '.kgggggk.', '..kkkkk..'],
  tired: ['..kkkkk..', '.kgggggk.', 'kgggggggk', 'kgkkgkkgk', 'kgggggggk', 'kgggggggk', 'kggkkkggk', '.kgggggk.', '..kkkkk..'],
  busy: ['..kkkkk..', '.kgggggkb', 'kgggggkbb', 'kgkgggkgk', 'kgggggggk', 'kggkkkggk', 'kgggggggk', '.kgggggk.', '..kkkkk..'],
  skull: ['..kkkkk..', '.kwwwwwk.', 'kwwwwwwwk', 'kwkkwkkwk', 'kwkkwkkwk', 'kwwwkwwwk', '.kwwwwwk.', '..kwkwk..', '..kkkkk..'],
  run: ['....k....', '....kk...', 'kkkkkyk..', 'kyyyyyyk.', 'kyyyyyyyk', 'kyyyyyyk.', 'kkkkkyk..', '....kk...', '....k....'],
  tree: ['....y....', '...kgk...', '..kgggk..', '..kgrgk..', '.kgggggk.', '.kgyGggk.', 'kgggggrgk', 'kkkknkkkk', '...knk...'],
  gift: ['.kk...kk.', 'kyyk.kyyk', '.kkykykk.', 'kkkkykkkk', 'krrkykrrk', 'krrkykrrk', 'kRrkykrRk', 'kRRkykRRk', 'kkkkkkkkk'],
  planet: ['...kkk...', '.kkbbbkk.', 'kbbgbbbbk', 'kbggbbbbk', 'kbbbbbgbk', 'kbbbbggbk', 'kBbbbbbBk', '.kkBBBkk.', '...kkk...'],
  snow: ['....w....', '.w..w..w.', '..w.w.w..', '...www...', 'wwwwwwwww', '...www...', '..w.w.w..', '.w..w..w.', '....w....'],
};

const urls = {};
for (const [name, rows] of Object.entries(GRIDS)) urls[name] = gridSprite(rows, COLORS, name === 'snow').toDataURL();

// <img> HTML for an icon, `zoom` screen pixels per art pixel.
export function icon(name, zoom = 2) {
  return `<img class="px-icon" src="${urls[name]}" width="${11 * zoom}" height="${11 * zoom}" alt="">`;
}

export const RESOURCE_INFO = {
  o2: { icon: icon('o2'), label: 'O2' },
  food: { icon: icon('food'), label: 'Food' },
  water: { icon: icon('water'), label: 'Water' },
  engine: { icon: icon('engine'), label: 'Engine' },
  heat: { icon: icon('heat'), label: 'Heat' },
};

export const TASK_ICONS = {
  repairEngine: icon('wrench'),
  makeO2: icon('o2'),
  cookFood: icon('food'),
  purifyWater: icon('water'),
  fixHeater: icon('heat'),
  rest: icon('rest'),
};
