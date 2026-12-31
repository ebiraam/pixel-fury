// Buttons: which key or controller button does what, reading them, and drawing their pictures.
// Everything the player can change is kept in SET and saved in the browser.
const ACTIONS = [ // code, name, short name, what it does
  ['l', 'Move left', '\u2190'], ['r', 'Move right', '\u2192'], ['u', 'Jump', '\u2191'], ['d', 'Crouch', '\u2193'],
  ['1', 'Light punch', 'LP'], ['2', 'Heavy punch', 'HP'], ['3', 'Light kick', 'LK'], ['4', 'Heavy kick', 'HK'],
  ['b', 'Block', 'Block'], ['t', 'Grab', 'Grab'], ['a', 'Amplify', 'Amp'], ['o', 'Use the stage', 'Use'],
  ['s', 'Easy special', 'Easy'], ['x', 'Super', 'Super'], ['pause', 'Pause', 'Pause'],
];
const ACT = Object.fromEntries(ACTIONS.map(([k, name, short]) => [k, { name, short }]));
const KEYS0 = [
  { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', 1: 'KeyU', 2: 'KeyI', 3: 'KeyJ', 4: 'KeyK', b: 'Space', t: 'KeyL', a: 'KeyO', o: 'KeyH', s: 'KeyE', x: 'KeyQ', pause: 'KeyP' },
  { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', 1: 'Numpad4', 2: 'Numpad5', 3: 'Numpad1', 4: 'Numpad2', b: 'Numpad0', t: 'Numpad3', a: 'Numpad6', o: 'Numpad7', s: 'Numpad8', x: 'Numpad9', pause: 'NumpadAdd' },
];
const PAD0 = { l: 14, r: 15, u: 12, d: 13, 1: 2, 2: 3, 3: 0, 4: 1, b: 6, t: 4, a: 7, o: 5, s: 10, x: 11, pause: 9 }; // L2 block, L1 grab, R2 amplify, R1 stage, cross light kick, circle heavy kick, square light punch, triangle heavy punch
const PADNAME = { ps: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', '\u2191', '\u2193', '\u2190', '\u2192', 'PS'], xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '\u2191', '\u2193', '\u2190', '\u2192', 'Xbox'] };

const SAVE = 'pixel-fury';
const SET = Object.assign({ level: 'normal', keys: [{}, {}], pad: {}, pics: 'auto', music: 6, fx: 8, look: 1, shake: 1, rumble: 1, touchSize: 1, towers: {}, boss: 0, muted: false }, (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { return {}; } })());
{ // old or damaged settings go back to the normal ones
  if (!LEVELS[SET.level]) SET.level = 'normal'; if (!Array.isArray(SET.keys) || SET.keys.length !== 2) SET.keys = [{}, {}];
  SET.keys = SET.keys.map((m, i) => { const o = { ...KEYS0[i] }; for (const k in o) if (m && typeof m[k] === 'string') o[k] = m[k]; return o; });
  const p = { ...PAD0 }; for (const k in p) if (SET.pad && Number.isInteger(SET.pad[k])) p[k] = SET.pad[k]; SET.pad = p;
  for (const k of ['music', 'fx']) SET[k] = clamp(Math.round(+SET[k]) || 0, 0, 10); if (typeof SET.towers !== 'object' || !SET.towers) SET.towers = {}; delete SET.stage;
}
function saveSettings() { try { localStorage.setItem(SAVE, JSON.stringify(SET)); } catch (e) { /* storage is blocked, so settings last until the page closes */ } }
// Gives a button a new job. The job that had this button takes the old one, so nothing is ever left without a button.
function rebind(map, act, code) { const old = map[act], other = Object.keys(map).find(k => k !== act && map[k] === code); map[act] = code; if (other) map[other] = old; saveSettings(); }

// ---------- names and pictures of buttons ----------
const DEV = ['key', 'key']; // what each player used last: key, pad or touch
let padKind = 'ps'; const pics = () => SET.pics === 'auto' ? padKind : SET.pics;
const keyName = c => !c ? '?' : ({ Space: 'Space', ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', ShiftLeft: 'Shift', ShiftRight: 'R Shift', ControlLeft: 'Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', AltRight: 'R Alt', CapsLock: 'Caps', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .', NumpadEnter: 'Num Enter' })[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const label = (act, who = 0) => DEV[who] === 'touch' ? ACT[act].short : DEV[who] === 'pad' ? PADNAME[pics()][SET.pad[act]] || 'Button ' + SET.pad[act] : keyName(SET.keys[who][act]);
const BTN_COL = { 1: '#f0a020', 2: '#e8481c', 3: '#38a0e0', 4: '#4848d8', b: '#5c6c90', t: '#2c9c7c', a: '#e0b020', o: '#a07038', s: '#8c48c8', x: '#e03880' };

// ---------- one player's buttons ----------
class Pad { // quick taps are kept until the next step reads them
  constructor() { this.held = {}; this.tap = {}; this.since = 99; }
  set(k, src, on) { const h = this.held[k] || (this.held[k] = new Set()); if (on) { if (!h.has(src)) this.tap[k] = 1; h.add(src); } else h.delete(src); }
  read() {
    const o = { ...NO_INPUT }, on = k => this.held[k] && this.held[k].size > 0;
    for (const k of ['l', 'r', 'u', 'd', 'b']) o[k] = +(on(k) || k !== 'l' && k !== 'r' && !!this.tap[k]);
    for (const k of ['1', '2', '3', '4', 't', 'a', 'o', 's', 'x']) o[k] = +!!this.tap[k];
    this.since = o.a ? 0 : this.since + 1; if (o.b && (o.a || this.tap.b && this.since < 5)) { o.x = 1; o.a = 0; this.since = 99; } // block and amplify together
    this.tap = {}; if (o.l && o.r) o.l = o.r = 0; return o;
  }
  clear() { this.held = {}; this.tap = {}; }
}
const pads = [new Pad(), new Pad()];
