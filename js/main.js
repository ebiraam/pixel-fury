// Input, menus, health bars, effects and the main loop.
const cv = document.getElementById('game'), u = cv.getContext('2d'); // the screen
const wcv = mkCanvas(SW, SH), g = wcv.getContext('2d'); g.imageSmoothingEnabled = false; // the pixel art world, enlarged onto it
const TICK = 1000 / 60;

// ---------- input ----------
const KEYS1 = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyF: 'p', KeyG: 'k', KeyH: 's', KeyR: 'x', KeyT: 'b', KeyE: 't', KeyQ: 'o' };
const KEYS2 = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyJ: 'p', KeyK: 'k', KeyL: 's', KeyU: 'x', KeyI: 'b', Numpad1: 'p', Numpad2: 'k', Numpad3: 's', Numpad4: 'b', Numpad5: 'x', KeyO: 't', Numpad6: 't', Semicolon: 'o', Numpad0: 'o' };
const PADMAP = { 0: 'u', 1: 's', 2: 'p', 3: 'k', 4: 'b', 6: 't', 5: 'x', 7: 'o', 9: 'start', 12: 'u', 13: 'd', 14: 'l', 15: 'r' };
const KEY_LABEL = { x: ['R', 'U', 'Super', 'RB'], s: ['H', 'L', 'Special', 'B'], t: ['E', 'O', 'Throw', 'LT'], o: ['Q', ';', 'Use', 'RT'] };
let padUsed = false; const label = (k, side) => KEY_LABEL[k][TOUCH ? 2 : padUsed && !side ? 3 : G.opt.players === 2 ? side : 0];
class Pad { // one player's buttons; quick taps are kept until the next step reads them
  constructor() { this.held = {}; this.tap = {}; this.extra = {}; }
  set(k, src, on) { const h = this.held[k] || (this.held[k] = new Set()); if (on) { if (!h.has(src)) this.tap[k] = 1; h.add(src); } else h.delete(src); }
  read() {
    const o = { ...NO_INPUT }, on = k => this.held[k] && this.held[k].size > 0;
    for (const k of ['l', 'r', 'u', 'd', 'b']) o[k] = +(on(k) || (k === 'u' || k === 'b') && !!this.tap[k]);
    for (const k of ['p', 'k', 's', 'x', 't', 'o']) o[k] = +!!this.tap[k];
    this.tap = {}; if (o.l && o.r) o.l = o.r = 0; return o;
  }
  clear() { this.held = {}; this.tap = {}; }
}
const pads = [new Pad(), new Pad()];

// Settings are kept between visits where the browser allows it.
const SAVE = 'pixel-fury', saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { return {}; } })();
const STAGE_KEYS = ['auto', ...Object.keys(STAGES)];
if (saved.muted === true) Sound.muted = true;
if (saved.look === 0) Look.on = false; Look.init();

const levels = c => c.levels.map(l => ({ high: 'high', mid: 'mid', low: 'low', overhead: 'over' })[l]).join(', ');
const HUE = { kaito: 'wave', zara: 'gold', bruno: 'gold', volt: 'ice', nyx: 'dark', ember: 'fire', rivet: 'gold', goh: 'gold', ren: 'mind', sora: 'jade', kaen: 'hell' }, SWEEP = { zara: '#ffc040', bruno: '#ff8050', volt: '#60d0ff', kaito: '#70d8f0' }; // colours of each fighter's energy
const G = {
  mode: 'title', t: 0, sel: 0, rows: null, opt: { players: 1, level: LEVELS[saved.level] ? saved.level : 'easy', stage: STAGE_KEYS.includes(saved.stage) ? saved.stage : 'auto' }, cur: [0, 1], lock: [false, false], ladder: [], world: null, views: [],
  grit: [], pv: [[0, 0], [0, 0]], fx: [], floats: [], bits: [], lights: [], cshow: [null, null], zoom: 1, fx0: 320, fy0: 200, cut: null, banner: null, koAt: null, shake: 0, flash: 0, dark: 0, lag: [1, 1], slow: 0, done: {}, dummy: 0, attract: 0,

  // ---------- moving between screens ----------
  go(mode) { this.mode = mode; this.t = 0; this.sel = 0; this.rows = null; pads.forEach(p => p.clear()); this[mode + 'Open'] && this[mode + 'Open'](); },
  save() { try { localStorage.setItem(SAVE, JSON.stringify({ level: this.opt.level, stage: this.opt.stage, muted: Sound.muted, look: +Look.on })); } catch (e) { /* storage is blocked, so settings last until the page closes */ } },
  stageOf(b) { return this.opt.stage === 'auto' || this.mode === 'title' ? CHARS[b].stage : this.opt.stage; },
  titleOpen() { Sound.play('menu'); this.demo(); },
  demo() { const a = ROSTER[Math.floor(Math.random() * ROSTER.length)], b = ROSTER.filter(r => r !== a)[Math.floor(Math.random() * (ROSTER.length - 1))]; this.setWorld(a, b, {}); this.ai = [new AI('hard'), new AI('hard')]; this.world.phase = 'fight'; this.world.events = []; },
  menuOpen() {
    Sound.play('menu'); const L = Object.keys(LEVELS), o = this.opt;
    this.rows = [
      ['ARCADE: FIGHT THE COMPUTER', () => { o.players = 1; o.training = 0; this.go('select'); }], ['VERSUS: 2 PLAYERS', () => { o.players = 2; o.training = 0; this.go('select'); }],
      ['TRAINING: LEARN COMBOS', () => { o.players = 1; o.training = 1; this.go('select'); }], [() => `DIFFICULTY: ${o.level.toUpperCase()}`, d => { o.level = L[(L.indexOf(o.level) + (d || 1) + 3) % 3]; this.save(); }, 1],
      [() => `STAGE: ${o.stage === 'auto' ? 'AUTO' : STAGES[o.stage].title.toUpperCase()}`, d => { o.stage = STAGE_KEYS[(STAGE_KEYS.indexOf(o.stage) + (d || 1) + 5) % 5]; this.save(); }, 1], ['HOW TO PLAY', () => this.go('help')],
      ...(Look.ok ? [[() => 'GRAPHICS: ' + (Look.on ? 'MODERN' : 'CLASSIC'), () => { Look.on = !Look.on; this.save(); }, 1]] : []),
    ];
  },
  selectOpen() { this.lock = [false, false]; this.stageBg = null; },
  helpOpen() { this.page = 0; this.rows = [[() => this.page ? 'CONTROLS' : 'NEXT: ADVANCED MOVES', () => { this.page = 1 - this.page; }], ['BACK', () => this.go('menu')]]; },
  picked() {
    const [a, b] = this.cur.map(i => ROSTER[i]);
    if (this.opt.players === 2 || this.opt.training) return this.vs(a, b);
    this.ladder = ROSTER.filter(r => r !== a).sort(() => Math.random() - 0.5); this.rung = 0; this.vs(a, this.ladder[0]);
  },
  vs(a, b) { this.warm = null; this.pair = [a, b]; this.go('vs'); Sound.play(null); Sound.super(); },
  fight() {
    const [a, b] = this.pair, two = this.opt.players === 2; this.setWorld(a, b, { training: this.opt.training }); this.done = {}; this.dummy = 0;
    this.ai = [null, two || this.opt.training ? null : new AI(this.opt.level)]; this.go('fight'); Sound.play(this.stageKey);
  },
  setWorld(a, b, opt) { this.world = new World(a, b, opt); this.stageKey = this.stageOf(b); this.views = this.world.f.map(f => new FighterView(f, { ...STAGES[this.stageKey].light, line: pack([14, 8, 22]) })); this.bits = []; this.lights = []; this.cshow = [null, null]; this.cut = this.banner = this.koAt = null; this.zoom = 1; this.lag = [1, 1]; this.fx = []; this.floats = []; this.acc = 0; this.slow = 0; this.dark = 0; this.say = null; this.cam = CAM_MAX / 2; this.views.forEach(v => v.step(this.world)); },
  pause() {
    if (this.mode !== 'fight') return; this.mode = 'pause'; this.sel = 0; pads.forEach(p => p.clear());
    this.rows = [['RESUME', () => this.resume()], ['MOVE LIST', () => { this.mode = 'moves'; this.page = 0; this.sel = 0; this.rows = [['BACK', () => { this.mode = 'fight'; this.pause(); }]]; }]];
    if (this.opt.training) this.rows.push([() => 'DUMMY: ' + ['STANDS', 'BLOCKS', 'FIGHTS'][this.dummy], d => { this.dummy = (this.dummy + (d || 1) + 3) % 3; this.ai[1] = this.dummy === 2 ? new AI(this.opt.level) : null; }, 1]);
    this.rows.push(['RESTART', () => this.fight()], ['CHOOSE FIGHTER', () => this.go('select')], ['MAIN MENU', () => this.go('menu')]);
  },
  resume() { this.mode = 'fight'; this.rows = null; pads.forEach(p => p.clear()); },
  result(win) {
    const two = this.opt.players === 2, me = win.side === 0; this.mode = 'result'; this.sel = 0; this.t = 0; this.winner = win; Sound.play(null); Sound.win();
    this.champ = !two && me && this.rung === this.ladder.length - 1; this.rows = [];
    if (two) this.rows.push(['REMATCH', () => this.vs(...this.pair)]);
    else if (this.champ) this.rows.push(['PLAY AGAIN', () => this.go('select')]);
    else if (me) this.rows.push(['NEXT FIGHT', () => { this.rung++; this.vs(this.pair[0], this.ladder[this.rung]); }]);
    else this.rows.push(['CONTINUE: TRY AGAIN', () => this.vs(...this.pair)]);
    if (!this.champ) this.rows.push(['CHOOSE FIGHTER', () => this.go('select')]); this.rows.push(['MAIN MENU', () => this.go('menu')]);
  },

  // ---------- menu buttons: k is l r u d ok back ----------
  menuKey(k, who = 0) {
    if (this.mode === 'title') { if (k === 'ok') { Sound.blip(1); this.go('menu'); } return; }
    if (this.mode === 'select') return this.selectKey(k, who);
    if (this.mode === 'vs') { if (k === 'ok' && this.t > 20) this.fight(); return; }
    if ((this.mode === 'moves' || this.mode === 'help') && (k === 'l' || k === 'r')) { this.page = 1 - this.page; return Sound.blip(0); }
    if (!this.rows) return; const n = this.rows.length, R = this.rows[this.sel];
    if (k === 'u' || k === 'd') { this.sel = (this.sel + (k === 'u' ? n - 1 : 1)) % n; Sound.blip(0); }
    else if (k === 'ok') { Sound.blip(1); R[1](); }
    else if ((k === 'l' || k === 'r') && R[2]) { R[1](k === 'l' ? -1 : 1); Sound.blip(0); }
    else if (k === 'back') { if (this.mode === 'pause') this.resume(); else if (this.mode === 'help') this.go('menu'); else if (this.mode === 'moves') R[1](); else if (this.mode === 'menu') this.go('title'); }
  },
  selectKey(k, who) {
    const two = this.opt.players === 2, tr = this.opt.training; if (!two) who = tr && this.lock[0] ? 1 : 0;
    if (k === 'back') { if (this.lock[who]) this.lock[who] = false; else if (who && !two) this.lock[0] = false; else this.go('menu'); return Sound.blip(0); }
    if (this.lock[who] || this.lock[0] && !two && !tr) return;
    if (k === 'l' || k === 'r' || k === 'u' || k === 'd') { const n = ROSTER.length, C = two || tr && this.lock[0] ? 4 : 6, i = this.cur[who], R = Math.ceil(n / C); if (k === 'l' || k === 'r') this.cur[who] = (i + (k === 'l' ? n - 1 : 1)) % n; else this.cur[who] = Math.min(n - 1, (Math.floor(i / C) + (k === 'u' ? R - 1 : 1)) % R * C + i % C); Sound.blip(0); }
    if (k === 'ok') { this.lock[who] = true; Sound.combo(); if (this.lock[0] && (this.lock[1] || !two && !tr)) this.after = 26; }
  },

  // ---------- one step, 60 times a second ----------
  tick() {
    this.t++; const w = this.world;
    if (this.mode === 'select' && this.after > 0 && --this.after === 0) return this.picked();
    if (this.mode === 'vs' && this.t > 130) return this.fight();
    if (this.mode === 'title' || this.mode === 'fight' || this.mode === 'result' && w) {
      const i = [0, 1].map(n => this.mode === 'result' ? NO_INPUT : this.ai[n] ? this.ai[n].think(w.f[n], w.f[1 - n], w) : pads[n].read());
      if (this.mode === 'fight' && this.opt.training && this.dummy === 1) { const m = w.a.move; i[1] = { ...NO_INPUT, b: 1, d: m && m.level === 'low' || w.shots.some(s => s.m.level === 'low') ? 1 : 0 }; }
      if (this.mode !== 'result') w.step(i[0], i[1]);
      if (w.phase !== 'ko') this.koAt = null; const ev = w.events; w.events = []; if (this.mode !== 'result') for (const e of ev) { this.handle(e); if (this.world !== w || this.mode === 'result') return; }
      this.views.forEach(v => v.step(w)); this.stepFx(w);
      if (this.mode === 'title' && (w.phase !== 'fight' || this.t % 1500 === 0)) { if (w.phase !== 'ko' || w.t > 150) this.demo(); }
    }
  },
  quiet() { return this.mode === 'title'; },
  float(side, s, col, life = 60, big = 0) { if (!this.quiet()) { this.floats = this.floats.filter(p => p.side !== side || p.big !== big); this.floats.push({ s, side, col, t: 0, life, big }); } },
  add(f, x, y, o = {}) { this.fx.push({ f, x, y, t: 0, sp: 2, a: 1, ...o }); },
  handle(e) {
    const f = e.f, q = this.quiet(), S = q ? new Proxy({}, { get: () => () => {} }) : Sound, x = e.x * PX, y = FLOOR - e.y * PX;
    switch (e.type) {
      case 'round': if (!q) { const last = this.world.f.every(f => f.wins === 1); if (!this.opt.training) this.say = { s: last ? 'FINAL ROUND' : 'ROUND ' + e.n, t: 0, life: 82 }; S.gong(); } break;
      case 'fight': if (!this.opt.training && !q) this.say = { s: 'FIGHT!', t: 0, life: 44, hot: 1 }; S.start(); break;
      case 'swing': if (e.m.special) { S.special(); if (!e.m.amped) this.float(f.side, e.m.name, '#ffffff'); } else S.swing(/kick/.test(e.name) || e.m.finisher); if (e.m.finisher || e.m.special || /punch2|kick|link|riposte/.test(e.name)) S.grunt(f.id, e.m.finisher || e.m.special); if (f.grounded) this.dust(f.x - f.face * 20, 1, -f.face); break;
      case 'super': S.super(); S.grunt(f.id, 2); this.dark = 74; this.superBy = f; if (!q) this.cut = { f, t: 0 }; break;
      case 'amp': S.amp(); this.float(f.side, e.m.name, '#ffd860', 60); this.add(FX.ring(HUE[f.id]), x || f.x * PX, FLOOR - (f.y + 90) * PX, { add: 1, w: 1.3 }); this.lights.push({ x: f.x * PX, y: FLOOR - (f.y + 90) * PX, r: 150, c: f.c.ui, t: 0, n: 16 }); this.sparks(f.x * PX, FLOOR - (f.y + 90) * PX, 14, 'gold', 0, 1); break;
      case 'breaker': S.breaker(); S.grunt(f.id, 2); this.float(f.side, 'COMBO BREAKER', '#80e8ff', 70); this.shake = 18; this.flash = 6; this.add(FX.huge('ice'), x, y, { add: 1, w: 1.1 }); this.add(FX.ring('ice'), x, FLOOR, { add: 1, sp: 3, w: 2.4 }); this.lights.push({ x, y, r: 230, c: '#50b0ff', t: 0, n: 20 }); this.sparks(x, y, 30, 'ice', 0, 1.4); break;
      case 'tech': S.perfect(); S.block(); this.float(f.side, 'THROW BREAK', '#80e8ff', 55); this.add(FX.heavy('block'), x, y, { add: 1 }); this.sparks(x, y, 14, 'block', 0, 1); this.dust(e.x, 4); break;
      case 'dash': S.jump(); this.dust(f.x, 3, -f.face * f.dashDir); break;
      case 'vault': S.swing(1); S.step2(); this.dust(f.x, 5); break;
      case 'smash': S.thud(); S.block(); this.shake = Math.max(this.shake, 10); this.add(FX.heavy('fire'), x, y, { add: 1 }); this.dust(e.x, 5); this.sparks(x, y, 18, 'dust', 0, 1.3); break;
      case 'jump': S.jump(); this.dust(f.x, 2); break;
      case 'land': S.land(); this.dust(f.x, 2); break;
      case 'thud': S.thud(); this.dust(f.x, 6); this.shake = Math.max(this.shake, 9); this.add(FX.ring('dust'), f.x * PX, FLOOR, { sp: 2, a: 0.6 }); break;
      case 'grab': S.grab(); break;
      case 'restand': S.amp(); this.float(f.side, 'COMBO THROW', '#a0e8ff', 55); this.add(FX.ring('block'), f.x * PX, FLOOR - 76, { add: 1, w: 1.2 }); break;
      case 'shot': if (f.move && f.move.toss) { S.swing(1); break; } if (f.move && /kunai|blade/.test(f.move.shot.kind)) { S.swing(1); break; } S.shot(); this.add(FX.ring(HUE[f.id]), (f.x + 60 * f.face) * PX, FLOOR - 78, { add: 1 }); break;
      case 'strike': if (e.kind === 'mind') { S.quake(); S.zap(); this.shake = 8; this.add(FX.ring('mind'), e.x * PX, FLOOR, { add: 1, sp: 3, w: 1.4 }); for (let n = 0; n < 4; n++) this.add(FX.ring('mind'), e.x * PX, FLOOR - 24 - n * 34, { add: 1, sp: 2 + n % 2, w: 0.9 - n * 0.12 }); if (e.m.amped) this.add(FX.huge('mind'), e.x * PX, FLOOR - 70, { add: 1 }); this.lights.push({ x: e.x * PX, y: FLOOR - 80, r: 140, c: '#6478ff', t: 0, n: 18 }); this.sparks(e.x * PX, FLOOR - 50, 16, 'mind', 0, 1.1); break; }
        if (e.kind === 'sword') { S.block(); S.quake(); this.shake = 13; this.add(FX.heavy('mind'), e.x * PX, FLOOR - 20, { add: 1 }); this.lights.push({ x: e.x * PX, y: FLOOR - 50, r: 170, c: '#7c8cff', t: 0, n: 18 }); this.sparks(e.x * PX, FLOOR - 14, 18, 'mind', 0, 1.4); this.dust(e.x, 5); break; }
        if (e.kind === 'fire' || e.kind === 'hell') { const h = e.kind === 'hell'; if (h) { S.quake(); this.shake = 14; this.add(FX.pillar('hell'), e.x * PX, FLOOR + 8, { base: 1, add: 1, w: 1.5 }); this.add(FX.ring('hell'), e.x * PX, FLOOR, { add: 1, sp: 3, w: 1.5 }); this.lights.push({ x: e.x * PX, y: FLOOR - 70, r: 180, c: '#ff3860', t: 0, n: 20 }); this.sparks(e.x * PX, FLOOR - 20, 18, 'hell', 0, 1.4); this.dust(e.x, 5); break; }
          S.quake(); this.shake = 10; this.add(FX.pillar(), e.x * PX, FLOOR + 8, { base: 1, add: 1, w: e.m.amped ? 1.35 : 1 }); this.lights.push({ x: e.x * PX, y: FLOOR - 70, r: 150, c: '#ff8030', t: 0, n: 20 }); this.sparks(e.x * PX, FLOOR - 20, 14, 'fire', 0, 1.2); this.dust(e.x, 3); break; }
        if (e.kind === 'rocket') { S.quake(); this.shake = 14; this.add(FX.huge('fire'), e.x * PX, FLOOR - 40, { add: 1 }); this.lights.push({ x: e.x * PX, y: FLOOR - 40, r: 190, c: '#ff9040', t: 0, n: 18 }); this.sparks(e.x * PX, FLOOR - 20, 20, 'fire', 0, 1.5); this.dust(e.x, 6); break; }
        S.zap(); this.shake = 12; this.add(FX.heavy('ice'), e.x * PX, FLOOR - 8, { add: 1 }); break;
      case 'warp': S.jump(); S.swing(1); for (const q of [e.x0, e.x1]) { for (let n = 0; n < 7; n++) this.add(FX.puff(f.id === 'kaen' ? 'hell' : 'dark'), (q + (hash(n + q) - 0.5) * 90) * PX, FLOOR - 14 - n * 17, { sp: 2 + n % 2 }); this.lights.push({ x: q * PX, y: FLOOR - 80, r: 110, c: f.c.ui, t: 0, n: 16 }); this.sparks(q * PX, FLOOR - 80, 12, HUE[f.id], 0, 1); if (f.id === 'kaen') this.add(FX.pillar('hell'), q * PX, FLOOR + 6, { base: 1, add: 1, w: 0.8 }); } break;
      case 'parry': S.perfect(); S.grab(); this.float(f.side, 'COUNTER', '#ffe8a0', 55); this.add(FX.ring('gold'), x, y, { add: 1, sp: 3, w: 1.5 }); this.add(FX.guard('gold'), (f.x + f.face * 34) * PX, y, { flip: f.face < 0, add: 1 }); this.lights.push({ x, y, r: 150, c: '#ffd860', t: 0, n: 16 }); break;
      case 'punish': this.float(f.side, 'PUNISH', '#ff9a50', 55, 1); break;
      case 'poor': this.float(f.side, 'NEEDS 1 POWER', '#ff9c90', 45); S.blip(0); break;
      case 'break': S.block(); this.add(FX.heavy('ice'), x, y, { add: 1 }); break;
      case 'block': { e.perfect ? S.perfect() : S.block(); this.add(FX.guard(e.perfect ? 'gold' : 'block'), (f.x + f.face * 34) * PX, y, { flip: f.face < 0, add: 1 }); this.lights.push({ x, y, r: e.perfect ? 120 : 70, c: e.perfect ? '#ffd860' : '#70a0ff', t: 0, n: 10 }); this.sparks(x, y, 6, 'block', f.face * 2, 1); if (e.perfect) this.float(f.side, 'FLAWLESS BLOCK', '#ffe070', 60), this.add(FX.ring('gold'), x, y, { add: 1, sp: 2, w: 1.2 }), this.sparks(x, y, 14, 'gold', f.face * 2, 1.2); break; }
      case 'hit': {
        const k = Math.min(1.8, e.power / 70), zap = e.kind === 'zap', bm = e.by.move, p = zap ? 'ice' : bm && !bm.toss && (bm.shot || bm.special || bm.super) && (/nyx|ren|kaen/.test(e.by.id) || e.by.id === 'kaito' && bm.shot) ? HUE[e.by.id] : 'fire'; this.views[f.side].flash = 3;
        this.add(e.big ? FX.huge(p) : k > 0.95 ? FX.heavy(p) : FX.hit(p), x, y, { add: 1, rot: Math.floor(Math.random() * 4) }); this.spray(x, y, 10 + 22 * k, e.dir * 1.5, 0.9 + k * 0.7); if (k > 0.95) this.add(FX.slash(p), x, y, { rot: 0, add: 1, sp: 2, w: 1.6 }); this.lights.push({ x, y, r: 90 + 60 * k, c: zap ? '#50b0ff' : '#ff9040', t: 0, n: 12 });
        this.sparks(x, y, 7 + 9 * k, p, e.dir * 2.2, k); if (zap) S.zap(); S.hit(e.power); if (k > 0.9 || Math.random() < 0.4) S.hurt(f.id);
        if (e.big) { S.quake(); this.shake = 26; this.add(FX.ring(p), x, FLOOR, { add: 1, sp: 3, w: 2 }); } else this.shake = Math.max(this.shake, e.power > 60 ? 9 : 4);
        if (!this.opt.training && f.side === 0 && !q) this.rumble(k); break;
      }
      case 'combo': S.combo(); if (!q) { this.banner = { s: e.name, side: f.side, t: 0, c: f.c.ui }; if (!f.side) this.done[e.name] = 1; } break;
      case 'ko': this.slow = e.timeUp ? 0 : 60; this.koAt = e.timeUp ? null : { t: 0, f: e.winner ? this.world.f[1 - e.winner.side] : this.world.a }; if (q) break; this.say = { s: e.timeUp ? 'TIME UP' : 'K.O.', t: 0, life: 170, hot: 1, sub: e.perfect ? 'PERFECT!' : e.winner ? e.winner.c.name + ' WINS' : 'DRAW' }; if (!e.timeUp) { S.ko(); this.flash = 12; this.shake = 24; } else S.gong(); break;
      case 'match': if (!q) this.result(e.winner); break;
    }
  },
  rumble(k) { try { for (const p of navigator.getGamepads()) if (p && p.vibrationActuator) p.vibrationActuator.playEffect('dual-rumble', { duration: 90 + 80 * k, strongMagnitude: Math.min(1, 0.4 * k), weakMagnitude: 0.4 }).catch(() => {}); } catch (e) { /* no motor */ } },
  dust(x, n, dir = 0) { this.spray(x * PX, FLOOR - 1, 8 + n * 11, dir, 0.8 + n * 0.09); for (let i = 0; i < n; i++) this.add(FX.puff(), x * PX + (Math.random() - 0.5) * 34, FLOOR - 5 - Math.random() * 5, { vx: (Math.random() - 0.5) * 2 + dir, vy: -0.2 - Math.random() * 0.3, sp: 3, a: 0.75 }); },
  // Fine grains, drops and small lumps. Each one is a formula of its age, so nothing has to be simulated.
  spray(x, y, n, dir, k = 1) { if (!Look.live) return; const C = LOOKS[this.stageKey].dust; for (let i = 0; i < n && this.grit.length < 1400; i++) { const lump = Math.random() < 0.1, a = Math.random() * 3.14, v = (0.6 + Math.random() * 3.4) * k; this.grit.push({ x: x + (Math.random() - 0.5) * 22, y: y - Math.random() * 3, vx: Math.cos(a) * v + dir * k * (0.6 + Math.random() * 1.8), vy: -Math.sin(a) * v * 0.9 - 0.4, g: lump ? 0.17 : 0.05 + Math.random() * 0.06, d: lump ? 0.985 : 0.93, s: lump ? 2 : 1, c: C[Math.floor(Math.random() * 3) + (Math.random() < 0.35)], t: 0, n: 20 + Math.random() * (lump ? 26 : 40) }); } },
  drawGrit(cam) { const sx = LOOKS[this.stageKey].sun(cam)[0]; for (const p of this.grit) { const e = (1 - Math.pow(p.d, p.t)) / (1 - p.d), x = p.x + p.vx * e - cam, y = Math.min(FLOOR + 8, p.y + p.vy * e + p.g * p.t * p.t * 0.5); if (x < 0 || x > SW) continue; const q = p.t / p.n; g.globalAlpha = Math.min(1, (1 - q) * 1.5) * (0.6 + 0.4 * Math.exp(-Math.abs(x - sx) / 120)); g.fillStyle = Math.abs(x - sx) < 70 && p.s < 2 ? LOOKS[this.stageKey].dust[3] : p.c; g.fillRect(x | 0, y | 0, p.s, p.s); } g.globalAlpha = 1; },
  motes(cam, t) { const L = LOOKS[this.stageKey], [sx, sy] = L.sun(cam); g.fillStyle = L.dust[3]; for (let i = 0; i < 54; i++) { const x = ((i * 97.3 + Math.sin(t * 0.006 + i * 2.1) * 34 + t * (0.08 + i % 5 * 0.03) - cam * (0.7 + i % 4 * 0.12)) % 660 + 660) % 660 - 10, y = 110 + (i * 53.7 + Math.sin(t * 0.009 + i) * 18 - t * 0.05 * (1 + i % 3) + 1e5) % 200; g.globalAlpha = (0.12 + 0.75 * Math.exp(-Math.hypot(x - sx, y - sy) / 130)) * (0.55 + 0.45 * Math.sin(t * 0.05 + i * 1.7)); g.fillRect(x | 0, y | 0, 1 + (i % 9 === 0), 1); } g.globalAlpha = 1; },
  sparks(x, y, n, pal, push, k) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 5 * Math.min(1.4, k); this.bits.push({ x, y, vx: Math.cos(a) * v + push, vy: Math.sin(a) * v - 1.6, t: 0, n: 14 + Math.random() * 16, c: PAL[pal] }); } },
  stepFx(w) {
    for (const k of ['shake', 'flash', 'dark', 'slow']) if (this[k] > 0) this[k]--; for (const v of this.views) if (v.flash > 0) { v.flash--; if (!v.flash) v.seen = -1; }
    for (const p of this.fx) { p.t++; if (p.vx !== undefined) { p.x += p.vx; p.y += p.vy; p.vx *= 0.93; } } this.fx = this.fx.filter(p => p.t < p.f.length * p.sp);
    for (const p of this.bits) { p.t++; p.px = p.x; p.py = p.y; p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.vx *= 0.96; if (p.y > FLOOR + 6) { p.y = FLOOR + 6; p.vy *= -0.45; } } this.bits = this.bits.filter(p => p.t < p.n);
    for (const p of this.grit) p.t++; this.grit = this.grit.filter(p => p.t < p.n);
    if (w.stop <= 0) for (const f of w.f) if (f.grounded) { if (f.state === 'walk' && f.t % 17 === 9) this.spray(f.x * PX, FLOOR, 7, -Math.sign(f.vx), 0.5); else if ((f.state === 'dash' || f.state === 'attack' && Math.abs(f.vx) > 6) && f.t % 2 === 0) this.spray(f.x * PX, FLOOR, 9, -Math.sign(f.vx), 0.9); else if (f.reeling && Math.abs(f.vx) > 3) this.spray(f.x * PX, FLOOR, 3, Math.sign(f.vx) * 0.6, 0.6); }
    for (const p of this.lights) p.t++; this.lights = this.lights.filter(p => p.t < p.n); for (const p of this.floats) p.t++; this.floats = this.floats.filter(p => p.t < p.life);
    if (this.say && ++this.say.t > this.say.life) this.say = null; if (this.cut && ++this.cut.t > 52) this.cut = null; if (this.banner && ++this.banner.t > 80) this.banner = null; if (this.koAt) this.koAt.t++; w.f.forEach((f, i) => { if (f.combo > 1) this.cshow[i] = { n: f.combo, d: f.comboDmg, t: this.cshow[i] && this.cshow[i].n === f.combo ? this.cshow[i].t + 1 : 0, out: 0 }; else if (this.cshow[i] && ++this.cshow[i].out > 40) this.cshow[i] = null; });
    if (w.stop <= 0) for (const f of w.f) if (f.state === 'attack' && f.phase === 'active') {
      const m = f.move, v = this.views[f.side];
      if (m.steam) { if (f.t === m.startup && !this.quiet()) Sound.quake(); const r = 30 + (f.t - m.startup) * 7; for (let n = 0; n < 3; n++) { const a = hash(f.t * 3 + n) * 6.283; this.add(FX.puff('steam'), (f.x + Math.cos(a) * r) * PX, FLOOR - (100 + Math.sin(a) * r * 0.9) * PX, { sp: 2, w: 1.7 }); } }
      if (m.wave) { const a = f.t - m.startup, x = f.x + f.face * (50 + a * m.wave); if (a === 0) { if (!this.quiet()) Sound.quake(); this.shake = m.super ? 34 : 14; } if (a % 2 === 0 && x > 0 && x < STAGE_W) this.add(FX.rock(m.super ? 1 : 0), x * PX, FLOOR + 5, { base: 1, add: 1 }), this.lights.push({ x: x * PX, y: FLOOR - 20, r: m.super ? 110 : 60, c: '#ff8030', t: 0, n: 12 }); if (a % 4 === 0) this.dust(x, 1); }
      if ((m.dash || m.rise || m.super && m.flurry || f.id === 'nyx' && m.special || m.warp || m.rapid) && f.t % 3 === 0 && v.last) v.ghosts.push({ im: this.tint(v), x: f.x, y: f.y + v.lift, t: 0 }); if ((m.dash || m.spin) && f.t % 4 === 0) this.dust(f.x - f.face * 30, 1, -f.face); if (f.rush && f.t % 2) this.sparks((f.x + f.face * 70) * PX, FLOOR - 80, 2, 'gold', f.face, 0.8);
    }
    if (w.stop <= 0) for (const f of w.f) if ((f.state === 'dash' || f.state === 'vault' || f.state === 'breaker') && f.t % 3 === 0) { const v = this.views[f.side]; if (v.last) v.ghosts.push({ im: this.tint(v), x: f.x, y: f.y + v.lift, t: f.state === 'dash' ? 4 : 0 }); }
    this.views.forEach(v => { v.ghosts.forEach(q => q.t++); v.ghosts = v.ghosts.filter(q => q.t < 13); });
  },
  tint(v) { const P = this.pool = this.pool || [], n = this.poolN = ((this.poolN || 0) + 1) % 16, c = P[n] || (P[n] = mkCanvas(300, 250)), q = c.getContext('2d'); q.globalCompositeOperation = 'copy'; q.drawImage(v.last, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = v.f.c.ui; q.fillRect(0, 0, 300, 250); return c; },

  // ---------- the fight, drawn at 640 x 360 ----------
  drawFight() {
    const w = this.world, S = STAGES[this.stageKey], want = clamp((w.a.x + w.b.x) / 2 * PX - SW / 2, 0, CAM_MAX); this.cam += (want - this.cam) * 0.14;
    const cam = Math.round(this.cam), k = this.shake > 0 && !REDUCED ? Math.min(7, this.shake / 3) : 0, sx = Math.round(Math.sin(this.shake * 2.4) * k * 0.6), sy = Math.round(Math.cos(this.shake * 3.1) * k);
    g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, SW, SH); g.translate(sx, sy); drawStage(g, S, cam, w.t, w);
    if (this.dark > 0) { const f = this.superBy, x = f.x * PX - cam, y = FLOOR - 90 - f.y * PX, a = Math.min(1, this.dark / 14); g.globalAlpha = 0.84 * a; g.fillStyle = '#070312'; g.fillRect(-9, -9, SW + 18, SH + 18); g.globalAlpha = 1; if (this.dark > 24) { glow(g, x, y, 190, f.c.ui, 0.75); if (!REDUCED) { g.globalCompositeOperation = 'lighter'; g.fillStyle = f.c.ui; for (let i = 0; i < 34; i++) { const n = i / 34 * 6.283 + hash(i) * 0.2, r = 420 - ((74 - this.dark) * 14 + hash(i * 3) * 420) % 420; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(x + Math.cos(n) * r, y + Math.sin(n) * r); g.lineTo(x + Math.cos(n - 0.016) * (r + 130), y + Math.sin(n - 0.016) * (r + 130)); g.lineTo(x + Math.cos(n + 0.016) * (r + 130), y + Math.sin(n + 0.016) * (r + 130)); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } } }
    const live = Look.live, LK = LOOKS[this.stageKey]; if (live) { Look.bx.drawImage(wcv, 0, 0); Look.ax.clearRect(0, 0, SW, SH); }
    this.drawProps(w, cam);
    for (const f of w.f) { const x = f.x * PX - cam, q = clamp(1 - f.y / 420, 0.35, 1), lie = f.state === 'down' || f.state === 'ko' && f.y <= 0; g.fillStyle = '#080214'; g.globalAlpha = 0.5; for (let i = -5; i <= 6; i++) { const h = Math.sqrt(1 - i * i / 42) * (lie ? 58 : 36) * q; g.fillRect(Math.round(x - h), FLOOR + i, Math.round(h * 2), 1); } g.globalAlpha = 1; }
    const im = this.views.map((v, i) => (!v.last || v.flash > 0 || v.seen !== v.t && (v.t + i) % 2 === 0) ? (v.seen = v.t, v.render()) : v.last), pos = this.views.map(v => [Math.round(v.f.x * PX - cam - 150), Math.round(FLOOR - 215 - (v.f.y + v.lift) * PX)]);
    if (live) this.views.forEach((v, i) => this.castShadow(this.sil(v, im[i]), pos[i][0], 150, 215, (v.f.y + v.lift) * PX, cam, LK));
    if (S.gloss && !live) this.views.forEach((v, i) => { const y0 = Math.round(FLOOR + (v.f.y + v.lift) * PX); g.save(); g.beginPath(); g.rect(-9, FLOOR, SW + 18, 50); g.clip(); g.globalAlpha = S.gloss; g.translate(0, y0 + 215); g.scale(1, -1); g.drawImage(im[i], pos[i][0], 0); g.restore(); });
    for (const s of w.strikes) if (s.t < s.at) { const x = s.x * PX - cam, r = 46 - s.t / s.at * 26, hot = s.kind === 'fire' || s.kind === 'rocket', rgb2 = { mind: ['#7c8cff', '#4858ff'], sword: ['#7c8cff', '#4858ff'], hell: ['#ff3860', '#ff2048'] }[s.kind] || (hot ? ['#ff8030', '#ff7020'] : ['#50d0ff', '#30a0ff']); g.globalAlpha = 0.8; g.fillStyle = s.t % 4 < 2 ? rgb2[0] : '#ffffff'; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283 + s.t * 0.1; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(FLOOR + Math.sin(a) * r * 0.24), 3, 1); } g.globalAlpha = 1; glow(g, x, FLOOR, 60, rgb2[1], s.t / 20); if (s.kind === 'sword') this.sword(x, FLOOR - 8 - (s.at - s.t) * 26, Math.PI / 2, 1.5); if (s.kind === 'rocket') { const y = FLOOR - 20 - (s.at - s.t) * 24; g.fillStyle = '#d8dce4'; g.fillRect(x - 5 | 0, y - 26 | 0, 10, 22); g.fillStyle = '#8c94a4'; g.fillRect(x + 1 | 0, y - 26 | 0, 4, 22); g.fillStyle = '#e8402c'; g.fillRect(x - 4 | 0, y - 4 | 0, 8, 5); g.fillRect(x - 2 | 0, y + 1 | 0, 4, 4); g.fillRect(x - 9 | 0, y - 28 | 0, 4, 9); g.fillRect(x + 5 | 0, y - 28 | 0, 4, 9); g.fillStyle = s.t & 1 ? '#fff4b0' : '#ffb030'; g.fillRect(x - 3 | 0, y - 42 - s.t % 3 * 4 | 0, 6, 15 + s.t % 3 * 4); glow(g, x, y - 34, 44, '#ff9030', 0.9); } }
    const front = w.a.state === 'attack' && !w.a.grabbing || w.b.grabbing || w.b.reeling ? 0 : 1;
    for (const i of [1 - front, front]) { this.drawFighter(i, im[i], pos[i], cam); if (live) Look.ax.drawImage(this.views[i].ra.nc, pos[i][0] + sx, pos[i][1] + sy); }
    for (const s of w.shots) this.drawShot(s, cam, w.t);
    for (const s of w.strikes) if (s.t >= 15 && s.kind === 'bolt') { const x = s.x * PX - cam; bolt(g, x + 26, -10, x, FLOOR, (s.t >> 1) + s.x, 18, [['#1858c0', 13], ['#48c8ff', 7], ['#ffffff', 3]]); bolt(g, x - 4, 120, x + (s.t % 3 - 1) * 60, 210, s.t + s.x, 12); glow(g, x, 160, 190, '#40a0ff', 0.7 * (1 - (s.t - 15) / 13)); }
    for (const p of this.lights) glow(g, p.x - cam, p.y, p.r * (0.7 + p.t / p.n * 0.5), p.c, (live ? 0.16 : 0.7) * (1 - p.t / p.n));
    for (const p of this.fx) { const c = p.f[Math.min(p.f.length - 1, Math.floor(p.t / p.sp))], W = c.width * (p.w || 1), H = c.height; g.save(); g.translate(Math.round(p.x - cam), Math.round(p.y)); if (p.rot) g.rotate(p.rot * Math.PI / 2); if (p.flip) g.scale(-1, 1); if (p.a < 1) g.globalAlpha = p.a; g.drawImage(c, Math.round(-W / 2), Math.round(p.base ? -H : -H / 2), W, H); g.restore(); }
    for (const p of this.bits) { const q = p.t / p.n; g.fillStyle = p.c[5 - Math.floor(q * 5)]; if (p.px !== undefined) line(g, p.px - cam, p.py, p.x - cam, p.y, q < 0.4 ? 2 : 1); }
    if (live) { this.drawGrit(cam); this.motes(cam, w.t); } S.front(g, cam, w.t); if (!live) drawVignette(g); g.restore();
    if (this.flash > 0 && !REDUCED) { g.globalAlpha = this.flash / 16; g.fillStyle = '#ffffff'; g.fillRect(0, 0, SW, SH); g.globalAlpha = 1; }
    // camera: closes in on supers and knockouts
    let z = 1, fx = 320, fy = 200; if (this.koAt && this.koAt.t < 100 && !REDUCED) { z = 1.32; fx = this.koAt.f.x * PX - cam; fy = 226 - this.koAt.f.y * PX * 0.5; } else if (this.dark > 26 && !REDUCED) { z = 1.24; fx = this.superBy.x * PX - cam; fy = 210; } if (this.quiet()) z = 1; this.zoom += (z - this.zoom) * 0.12; if (this.zoom < 1.004) this.zoom = 1; const e = k > 0 ? 8 : 0; if (e) this.zoom = Math.max(this.zoom, 1.05); this.fx0 += (fx - this.fx0) * 0.16; this.fy0 += (fy - this.fy0) * 0.16;
    const W = SW / this.zoom, H = SH / this.zoom; this.show(clamp(this.fx0 - W / 2, e, SW - W - e), clamp(this.fy0 - H / 2, e, SH - H - e), W, H, live && this.scene(w, cam, sx, sy, LK));
  },
  sil(v, im) { const c = v.sc || (v.sc = mkCanvas(300, 250)); if (v.scT === v.seen && v.scT !== undefined && v.scI === im) return c; v.scT = v.seen; v.scI = im; const q = c.getContext('2d'); q.globalCompositeOperation = 'copy'; q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#07021a'; q.fillRect(0, 0, 300, 250); return c; },
  castShadow(c, x, ox, oy, air, cam, LK, base = FLOOR) { // the outline, laid on the floor away from the light. Soft where it is far from the feet
    const sh = clamp((x + ox - LK.sun(cam)[0]) / 210, -1.15, 1.15) * 0.75; for (let i = 0; i < 4; i++) { const sq = 0.17 + i * 0.022, s = sh + (i - 1.5) * 0.035, q = Look.ax; q.save(); q.globalAlpha = LK.sh * 0.15 * (this.dark > 0 ? 0.3 : 1); q.beginPath(); q.rect(-9, base - 2, SW + 18, 60); q.clip(); q.transform(1, 0, -s, -sq, x + s * (oy + air), base + 2 + sq * (oy + air)); q.drawImage(c, 0, 0); q.restore(); } // read by the floor in gfx.js
  },
  scene(w, cam, sx, sy, LK) { // everything the lights need to know
    const L = [], add = (x, y, r, c, k) => { if (L.length < 8 && k > 0.02) L.push([x - cam + sx, y + sy, r, k, ...rgb(c).map(v => Math.pow(v / 255, 2.2))]); };
    for (const s of w.shots) if (s.kind !== 'object') add(s.x * PX, FLOOR - s.y * PX, s.m.super ? 190 : s.kind === 'kunai' ? 60 : s.kind === 'blade' ? 80 : 110, { spark: '#40a8ff', fire: '#ff8030', phoenix: '#ff8030', kunai: '#a060ff', blade: '#8090ff', crawl: '#ff4058' }[s.kind] || '#30d8e8', /kunai|blade/.test(s.kind) ? 0.8 : 1.7); for (const s of w.strikes) if (s.t >= s.at - 1) add(s.x * PX, FLOOR - 70, 190, { bolt: '#58b0ff', mind: '#7080ff', sword: '#7080ff', hell: '#ff4060' }[s.kind] || '#ff9040', (s.kind === 'fire' || s.kind === 'mind' ? 1.3 : 2.4) * Math.max(0, 1 - (s.t - s.at + 1) / 13));
    for (const f of w.f) if (f.state === 'attack' && f.move && (f.move.special || f.move.super) && f.phase !== 'recovery') add((f.x + f.face * 40) * PX, FLOOR - (f.y + 105) * PX, 100, f.c.ui, 1.3); for (const p of this.lights.slice(-6)) add(p.x, p.y, p.r * 1.15, p.c, 2.4 * (1 - p.t / p.n));
    const vel = [], box = []; this.views.forEach((v, i) => { const x = v.f.x * PX - cam, y = FLOOR - (v.f.y + v.lift) * PX, o = this.pv[i]; let dx = x - o[0], dy = y - o[1]; this.pv[i] = [x, y]; const l = Math.hypot(dx, dy), k = REDUCED || l > 60 ? 0 : Math.min(3.2, 46 / (l || 1)); vel.push(dx * k, dy * k); box.push(x - 100, y - 190, x + 100, y + 30); }); const dc = cam - (this.pc === undefined ? cam : this.pc); this.pc = cam;
    const sun = LK.sun(cam), big = REDUCED ? 0 : this.dark > 26 ? 0.05 : this.shake > 14 ? (this.shake - 14) / 12 * 0.07 : 0, at = this.dark > 26 ? this.superBy : null, l0 = this.lights[this.lights.length - 1];
    return { cam, sun: [sun[0] + sx, sun[1] + sy], beam: LK.beam, ray: LK.ray, rim: LK.rim, fog: LK.fog, mist: LK.mist, wet: LK.wet, bump: LK.bump, rain: LK.rain || 0, night: LK.night, disc: LK.disc, dark: Math.min(1, this.dark / 14), L: [...L, ...Array(8 - L.length).fill([0, 0, 1, 0, 0, 0, 0])].flatMap(q => q.slice(0, 4)), Lc: [...L, ...Array(8 - L.length).fill([0, 0, 1, 0, 0, 0, 0])].flatMap(q => q.slice(4)), box, vel, cv: REDUCED || Math.abs(dc) > 40 ? 0 : dc * 1.6, imp: [at ? at.x * PX - cam : l0 ? l0.x - cam : 320, at ? 210 : l0 ? l0.y : 200, big] };
  },
  drawProps(w, cam) {
    const A = propArt(this.stageKey);
    for (const p of w.props) { const x = p.x * PX - cam, im = A[p.type]; if (x < -60 || x > SW + 60 || p.type === 'toss' && p.wait > 0) continue; g.globalAlpha = 0.45; g.fillStyle = '#080214'; for (let i = -3; i <= 3; i++) { const hw = Math.sqrt(1 - i * i / 14) * im.width * 0.38; g.fillRect(Math.round(x - hw), FLOOR - 14 + i, Math.round(hw * 2), 1); } g.globalAlpha = 1; if (Look.live) { const c = im.sil || (im.sil = mkCanvas(im.width, im.height)); if (!c.done) { c.done = 1; const q = c.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#07021a'; q.fillRect(0, 0, im.width, im.height); } this.castShadow(c, Math.round(x - im.width / 2), im.width / 2, im.height, 0, cam, LOOKS[this.stageKey], FLOOR - 13); g.globalAlpha = LOOKS[this.stageKey].wet[0] + 0.05; g.save(); g.translate(0, FLOOR - 14); g.scale(1, -0.6); g.drawImage(im, Math.round(x - im.width / 2), -im.height); g.restore(); g.globalAlpha = 1; } g.drawImage(im, Math.round(x - im.width / 2), FLOOR - 11 - im.height); if (p.wait <= 0 && w.phase === 'fight' && !this.quiet()) { const k = 0.35 + 0.2 * Math.sin(w.t * 0.09 + p.x); glow(g, x, FLOOR - 40, 46, '#ffd060', k); } }
  },
  view: [0, 0, SW, SH],
  show(x = 0, y = 0, w = SW, h = SH, scene = null) { this.view = [x, y, w, h]; if (Look.live) { const c = Look.draw(wcv, scene || null, this.view, cv.width, cv.height); if (Look.ok) { u.drawImage(c, 0, 0, 1280, 720); return; } } u.imageSmoothingEnabled = false; u.drawImage(wcv, x, y, w, h, 0, 0, 1280, 720); u.imageSmoothingEnabled = true; },
  drawFighter(i, im, [x, y], cam) {
    const v = this.views[i], f = v.f, m = f.move, t = this.world.t, J = v.J, atk = f.state === 'attack' && m, P = p => [Math.round((f.x + p[0] * f.face) * PX - cam), Math.round(FLOOR - p[1] * PX)];
    for (const q of v.ghosts) { g.globalAlpha = 0.5 * (1 - q.t / 13); g.drawImage(q.im, Math.round(q.x * PX - cam - 150), Math.round(FLOOR - 215 - q.y * PX)); } g.globalAlpha = 1;
    const elec = f.id === 'volt', cx = f.x * PX - cam, cy = FLOOR - (f.y + 100) * PX;
    if (atk && (m.special || m.super) && f.phase !== 'recovery') glow(g, cx, cy, 110, f.c.ui, Look.live ? 0.1 : 0.5);
    if (atk && m.field && f.phase === 'active') { glow(g, cx, cy, 150, '#30a0ff', 0.8); for (let b = 0; b < 7; b++) { const a = hash((t >> 1) + b * 17) * 6.283, r = 58 + hash(t + b) * 26; bolt(g, cx + Math.cos(a) * 14, cy + Math.sin(a) * 26, cx + Math.cos(a) * r, cy + Math.sin(a) * r, (t >> 1) + b * 7, 9, [['#2070d0', 3], ['#e0fcff', 1]]); } }
    const jig = (f.state === 'hit' || f.state === 'block' || f.state === 'launch') && this.world.stop > 0 ? (this.world.stop % 4 < 2 ? 2 : -2) : 0; if (atk && m.warp && f.t > 4 && f.t < m.startup + 1) g.globalAlpha = 0.28; g.drawImage(im, x + jig, y); g.globalAlpha = 1;
    drawTrail(g, v.trail, cam, atk && m.special || atk && m.super ? f.c.ui : SWEEP[f.id] || f.c.ui);
    if (atk && m.toss && f.phase === 'startup') { const o = propArt(this.stageKey).toss, a = P(J.haN), b = P(J.haF); g.drawImage(o, Math.round((a[0] + b[0]) / 2 - o.width / 2), Math.round(Math.min(a[1], b[1]) - o.height * 0.75)); }
    if (!atk) return;
    if (m.reach && f.t >= m.startup && f.t < m.startup + m.active + 10) { // the hook and its chain
      const foe = this.world.f[1 - i], [a, b] = P(J.haN), out = Math.min(f.t - m.startup, m.active), back = Math.max(0, f.t - m.startup - m.active) / 10; let L = (60 + out * m.reach) * PX * (1 - back); if (f.landed) L = Math.abs(foe.x - f.x) * PX - 10; const e = Math.round(f.x * PX - cam + f.face * L), n = Math.floor(Math.abs(e - a) / 5);
      for (let k = 0; k < n; k++) { const X = a + (e - a) * k / n, Y = b + Math.sin(k * 0.9 + t * 0.7) * (f.landed ? 0.6 : 2); g.fillStyle = k % 2 ? '#8c94a4' : '#e4e8f0'; g.fillRect(Math.round(X), Math.round(Y) - 1, 4, k % 2 ? 2 : 3); } g.save(); g.translate(e, b); g.scale(f.face, 1); g.fillStyle = '#1c1828'; g.fillRect(-7, -9, 17, 18); g.fillStyle = '#f0ac20'; g.fillRect(-6, -4, 7, 8); g.fillStyle = '#dfe4ec'; g.fillRect(1, -8, 7, 4); g.fillRect(1, 4, 7, 4); g.fillRect(6, -5, 3, 4); g.fillRect(6, 1, 3, 4); g.restore(); glow(g, e, b, 34, '#ffd060', 0.6);
    }
    if (m.breath && f.phase === 'active') { const [a, b] = P(J.head), q = f.t - m.startup, n = Math.min(4, 1 + (q >> 1)), F = FX.wave('hell'); g.save(); g.translate(a + f.face * 8, b + 5); g.scale(-f.face, 1); g.globalAlpha = q > m.active - 5 ? 0.5 : 0.95; for (let i = n; i > 0; i--) { const w = 44 + i * 17, h = 18 + i * 17; g.drawImage(F[((t >> 1) + i * 3) % 8], -i * 25 - w * 0.45, -h / 2 + Math.sin(t * 0.7 + i) * 2, w, h); } g.restore(); g.globalAlpha = 1; glow(g, a + f.face * 60, b, 90, '#ff3850', 0.5); if (t % 2) this.sparks(f.x * PX + f.face * (40 + hash(t) * 70), b, 1, 'hell', f.face * 2, 0.7); }
    if (m.kind === 'mind' && f.t > 3 && f.phase !== 'recovery') { const [a, b] = P(J.haF); glow(g, a, b, 54, '#6478ff', 0.8); g.fillStyle = '#c4ceff'; for (let k = 0; k < 16; k++) { const q = k / 16 * 6.283 + t * 0.12; g.fillRect(Math.round(a + Math.cos(q) * 17), Math.round(b + Math.sin(q) * 17), 2, 2); } }
    if (m.counter && f.phase === 'active') { const [a, b] = P([34, 105]); glow(g, a, b, 80, '#ffd860', 0.45 + 0.15 * Math.sin(t * 0.4)); g.fillStyle = '#ffe8a0'; for (let k = 0; k < 30; k++) { const q = k / 30 * 6.283 + t * 0.07; g.globalAlpha = 0.4 + 0.5 * (k % 3 === 0); g.fillRect(Math.round(a + Math.cos(q) * 26), Math.round(b + Math.sin(q) * 44), 2, 2); } g.globalAlpha = 1; }
    if (m.rise && f.phase === 'active') { const [a, b] = P(f.id === 'zara' || f.id === 'sora' ? J.ftN : J.haN); const s = FX.rock(1)[3 + (t >> 1) % 3]; if (f.id === 'kaito') { const c = FX.wave()[(t >> 1) % 8]; g.save(); g.translate(a, b + 10); g.rotate(-Math.PI / 2); g.drawImage(c, -78, -31); g.restore(); } glow(g, a, b, 70, f.c.ui, 0.8); }
    if (m.dash && !m.flurry && f.phase === 'active') { const [a, b] = P(f.id === 'bruno' ? J.head : f.id === 'zara' ? J.hip : f.id === 'sora' ? J.ftF : J.tip || J.haN); if (f.id !== 'zara') { const c = (elec ? sheet('dashice', 110, 62, 8, 'ice', () => 0) && FX.wave() : FX.wave())[(t >> 1) % 8]; g.save(); g.translate(a + f.face * 8, b); g.scale(f.face, 1); g.globalAlpha = 0.85; if (f.id === 'goh') g.drawImage(FX.puff()[2 + (t >> 1) % 3], -70, -10, 88, 40); else if (elec) for (let q = 0; q < 3; q++) bolt(g, -95 + hash(t + q) * 40, (hash(t * 3 + q) - 0.5) * 60, 12, 0, t + q * 5, 10, [['#2070d0', 3], ['#e0fcff', 1]]); else g.drawImage(FX.slash(f.id === 'ren' ? 'mind' : f.id === 'sora' ? 'jade' : 'fire')[(t >> 1) % 3], -110, -34, 124, 68); g.restore(); } glow(g, a, b, 74, elec ? '#40b0ff' : f.c.ui, Look.live ? 0.4 : 0.8); }
    if (f.phase === 'startup' && (m.special || m.super) && !m.grab) { const [a, b] = P(m.spin || /KICK|HEEL|FLIP|STEP$/.test(m.name) ? J.ftN : J.haF), q = f.t / m.startup; glow(g, a, b, 26 + q * 30, f.c.ui, 0.9); g.fillStyle = '#ffffff'; for (let n = 0; n < 10; n++) { const an = n * 0.63 + t * 0.1, r = 38 * (1 - (q + n * 0.13) % 1); g.fillRect(Math.round(a + Math.cos(an) * r), Math.round(b + Math.sin(an) * r), 2, 2); } }
    if (m.rocket && f.phase === 'active') { const a = Math.round(cx - f.face * 14), k = (f.t - m.startup) % 12; if (k < 8) { const y = cy - 34 - k * 22; g.fillStyle = '#d8dce4'; g.fillRect(a - 4, y, 8, 18); g.fillStyle = '#e8402c'; g.fillRect(a - 3, y - 5, 6, 5); g.fillStyle = k & 1 ? '#fff4b0' : '#ffb030'; g.fillRect(a - 3, y + 18, 6, 12); glow(g, a, y + 22, 50, '#ff9030', 0.9); } if (t % 2) this.add(FX.puff('steam'), f.x * PX - f.face * 14, cy - 20, { w: 1.2 }); }
    if (m.storm && !m.rocket && !m.kind && f.phase === 'active') { const [a, b] = P(J.haN); bolt(g, a, b, a + (hash(t >> 1) - 0.5) * 90, -8, t >> 1, 16); glow(g, a, b, 80, '#50c0ff', 1); }
    if (m.spin && f.phase === 'active') { g.globalCompositeOperation = 'lighter'; for (let n = 0; n < 3; n++) { g.strokeStyle = n ? f.c.ui : '#ffffff'; g.globalAlpha = 0.55 - n * 0.13; g.lineWidth = n ? 5 : 2; g.beginPath(); const s = -v.spin * f.face; g.ellipse(cx, P(J.ftF)[1] - 2, 62 + n * 5, 13 + n * 3, 0, s, s + 3.6); g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  },
  sword(x, y, a, k = 1) { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.fillStyle = '#141228'; g.fillRect(-26, -3, 16, 6); g.fillRect(-11, -6, 4, 12); g.fillRect(-7, -3, 44, 6); g.fillStyle = '#4a4470'; g.fillRect(-25, -2, 14, 4); g.fillStyle = '#d8c070'; g.fillRect(-10, -5, 2, 10); g.fillStyle = '#ffffff'; g.fillRect(-7, -2, 42, 2); g.fillStyle = '#a8b4e0'; g.fillRect(-7, 0, 40, 2); g.restore(); glow(g, x, y, 50 * k, '#7080ff', 0.6); },
  drawShot(s, cam, t) {
    const x = Math.round(s.x * PX - cam), y = Math.round(FLOOR - s.y * PX), d = s.dir;
    if (s.kind === 'object') { const o = propArt(this.stageKey).toss; g.save(); g.translate(x, y); g.rotate(Math.round(s.t * d * 0.3 / 0.39) * 0.39); g.drawImage(o, -o.width >> 1, -o.height >> 1); g.restore(); if (t % 3 === 0) this.dust(s.x, 1, -d); return; }
    if (s.kind === 'spark') { glow(g, x, FLOOR - 10, 80, '#30a0ff', 0.9); for (let i = 0; i < 4; i++) bolt(g, x - d * (34 - i * 6), FLOOR - 2, x + d * 14, FLOOR - 4 - hash((t >> 1) + i) * 30, (t >> 1) + i * 9, 13, [['#1c68d0', 4], ['#68dcff', 2], ['#ffffff', 1]]); if (t % 3 === 0) this.sparks(s.x * PX, FLOOR - 4, 1, 'ice', -d, 0.5); return; }
    if (s.m.amped) glow(g, x, y, 150, '#ffd860', 0.6);
    if (s.kind === 'kunai') { const n = s.m.amped ? 3 : 1; for (let k = 0; k < n; k++) { const X = x - d * k * 13, Y = y + (k - (n - 1) / 2) * 15; g.save(); g.translate(X, Y); g.scale(d, 1); g.globalAlpha = 0.5; g.fillStyle = '#a868ff'; g.fillRect(-46, -1, 34, 2); g.globalAlpha = 1; g.fillStyle = '#140c22'; g.fillRect(-15, -3, 30, 6); g.fillRect(-19, -4, 6, 8); g.fillStyle = '#7a34c8'; g.fillRect(-12, -1, 9, 3); g.fillStyle = '#dfe6f4'; g.fillRect(-3, -2, 12, 2); g.fillRect(9, -1, 5, 1); g.fillStyle = '#8c98b4'; g.fillRect(-3, 0, 12, 2); g.fillRect(9, 0, 4, 1); g.restore(); } glow(g, x, y, 46, '#a060ff', 0.6); return; }
    if (s.kind === 'blade') { for (let k = 3; k > 0; k--) { g.globalAlpha = 0.16 * (4 - k); g.fillStyle = '#7c8cff'; g.fillRect(x - d * (30 + k * 17) - 9, y - 1, 18, 2); } g.globalAlpha = 1; this.sword(x, y, s.m.amped ? (d > 0 ? 0 : Math.PI) : Math.round(s.t * d * 0.55 / 0.39) * 0.39, 1.15); return; }
    if (s.kind === 'crawl') { const F = FX.pillar('hell'), k = s.m.amped ? 0.62 : 0.44; glow(g, x, FLOOR - 14, 90, '#ff3050', 0.9); for (let i = 3; i >= 0; i--) { const c = F[3 + ((t >> 1) + i) % 3], q = k * (1 - i * 0.2); g.drawImage(c, Math.round(x - d * i * 17 - 45 * q * 1.3), Math.round(FLOOR + 5 - 210 * q), 90 * q * 1.3, 210 * q); } if (t % 2 === 0) this.sparks(s.x * PX, FLOOR - 10, 1, 'hell', -d, 0.6); return; }
    const big = !!s.m.super, hue = s.kind === 'fire' || s.kind === 'phoenix' ? 'fire' : 'wave', c = (big ? FX.tsunami(hue) : FX.wave(hue))[(t >> 1) % 8]; glow(g, x, y, big ? 210 : 88, hue === 'fire' ? '#ff7020' : '#28b8d0', 0.85); if (s.kind === 'phoenix') { const f = Math.sin(t * 0.28) * 0.35; for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { g.save(); g.translate(x - d * (16 + i * 14), y); g.scale(d, k); g.rotate(-2.1 + f + i * 0.28); g.drawImage(FX.slash('fire')[i], 0, -16, 128 - i * 18, 32); g.restore(); } } g.save(); g.translate(x, y); g.scale(d, 1); g.drawImage(c, big ? -140 : -80, -c.height / 2); g.restore(); if (t % (big ? 1 : 3) === 0) this.sparks(s.x * PX - d * 20, y + (Math.random() - 0.5) * (big ? 90 : 26), 1, hue, -d * 2, 0.6); if (big && t % 3 === 0) this.dust(s.x, 1, -d);
  },

  // ---------- sharp text and bars, laid out on 1280 x 720 ----------
  txt(s, x, y, size, col = '#fff', al = 'left', o = {}) {
    u.save(); u.translate(x, y); if (o.k) u.scale(o.k, o.k); if (o.it !== 0) u.transform(1, 0, -0.16, 1, 0, 0); u.font = o.body ? `600 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif` : `${size}px Anton, Impact, "Arial Narrow Bold", sans-serif`; u.textAlign = al; u.textBaseline = 'middle'; u.lineJoin = 'round'; if (o.a !== undefined) { if (o.a <= 0.02) { u.restore(); return; } u.scale(1, Math.min(1, o.a)); }
    if (o.line !== 0) { u.lineWidth = o.line || Math.max(3, size * 0.13); u.strokeStyle = o.edge || '#12081c'; u.strokeText(s, 0, size * 0.05); if (o.deep) { u.fillStyle = o.edge || '#12081c'; for (let i = 1; i <= o.deep; i++) u.strokeText(s, i * 0.5, size * 0.05 + i); } }
    if (Array.isArray(col)) { const d = u.createLinearGradient(0, -size * 0.45, 0, size * 0.5); col.forEach((c, i) => d.addColorStop(i / (col.length - 1), c)); u.fillStyle = d; } else u.fillStyle = col; u.fillText(s, 0, size * 0.05); u.restore();
  },
  poly(p, c, stroke, lw = 2) { u.beginPath(); p.forEach(([x, y], i) => i ? u.lineTo(x, y) : u.moveTo(x, y)); u.closePath(); if (c) { u.fillStyle = c; u.fill(); } if (stroke) { u.strokeStyle = stroke; u.lineWidth = lw; u.stroke(); } },
  slant(x, y, w, h, c, s = 0.28, stroke, lw) { this.poly([[x + h * s, y], [x + w + h * s, y], [x + w, y + h], [x, y + h]], c, stroke, lw); },
  vgrad(y, h, ...cs) { const d = u.createLinearGradient(0, y, 0, y + h); cs.forEach((c, i) => d.addColorStop(i / (cs.length - 1), c)); return d; },
  drawHud() {
    const w = this.world, tr = this.opt.training;
    w.f.forEach((f, i) => {
      const M = i ? x => 1280 - x : x => x, d = i ? -1 : 1, r = f.hp / f.c.hp, foe = w.f[1 - i]; if (!foe.combo) this.lag[i] += (r - this.lag[i]) * 0.07; if (this.lag[i] < r) this.lag[i] = r;
      const Q = (a, b, y, h, c, st, lw) => this.poly([[M(a), y], [M(b), y], [M(b - h * 0.35), y + h], [M(a - h * 0.35), y + h]], c, st, lw), x0 = 150, W = 420;
      // portrait
      const pf = [[M(24), 18], [M(136), 18], [M(108), 110], [M(24), 110]]; this.poly(pf, f.c.ui); u.save(); this.poly(pf); u.clip(); u.fillStyle = this.vgrad(18, 92, '#2a1a44', '#0e0818'); u.fillRect(i ? 1140 : 20, 18, 120, 94); u.imageSmoothingEnabled = false; const hurt = f.state === 'hit' || f.state === 'launch' || f.state === 'ko'; u.drawImage(portrait(f.c.head, 64, 50, 1.55, hurt ? 'hurt' : '', f.alt, d), i ? 1140 : 12, 12, 128, 100); if (hurt) { u.fillStyle = 'rgba(255,40,40,.28)'; u.fillRect(0, 0, 1280, 120); } u.imageSmoothingEnabled = true; u.restore(); this.poly(pf, null, '#12081c', 7); this.poly(pf, null, '#f6ecd0', 2.5);
      // health: it empties toward the portrait's far side, beside the timer it stays full
      Q(x0 - 6, x0 + W + 6, 28, 36, '#12081c'); Q(x0 - 2, x0 + W + 2, 31, 30, '#f6ecd0'); Q(x0, x0 + W, 34, 24, this.vgrad(34, 24, '#2a0a14', '#4c1420')); const E = q => x0 + W - W * q; Q(E(this.lag[i]), x0 + W, 34, 24, '#ff5a4a');
      const low = r < 0.28, blink = low && w.t % 20 < 10; if (r > 0.004) { Q(E(r), x0 + W, 34, 24, low ? this.vgrad(34, 24, blink ? '#ffd0a0' : '#ff9a50', '#e8401c', '#a01818') : this.vgrad(34, 24, '#fff2a0', '#ffc42c', '#f08a10')); Q(E(r), x0 + W - 2, 36, 6, 'rgba(255,255,255,.45)'); }
      this.txt(f.c.name, M(x0 + 2), 84, 27, '#fff', i ? 'right' : 'left'); if (!tr) for (let k = 0; k < 2; k++) { const cx = M(x0 + W - 24 - k * 30), on = f.wins > k; this.poly([[cx, 74], [cx + 11, 85], [cx, 96], [cx - 11, 85]], on ? '#ffc42c' : '#241634', '#f6ecd0', 2.5); if (on) this.poly([[cx, 79], [cx + 5, 85], [cx, 91], [cx - 5, 85]], '#fff8d8'); }
      // power
      const m = f.meter / METER, full = m >= 1, pw = 330, py = 676, pul = 0.5 + 0.5 * Math.sin(w.t * 0.2); Q(34, 34 + pw + 8, py - 4, 26, '#12081c'); Q(37, 37 + pw + 2, py - 1, 20, full ? '#fff' : '#a89cc8'); Q(38, 38 + pw, py + 2, 14, '#1c1440'); if (m > 0.01) Q(38, 38 + pw * m, py + 2, 14, full ? this.vgrad(py, 14, '#fff', '#ffd860', `rgb(255,${120 + pul * 90 | 0},40)`) : this.vgrad(py, 14, '#7088c8', '#344c9c', '#20306c')); const bars = Math.floor(f.meter / AMP_COST + 1e-6); if (!full && bars) Q(38, 38 + pw * bars / 4, py + 2, 14, this.vgrad(py, 14, '#c0fcff', '#40b8ff', '#2068d8')); for (let k = 1; k < 4; k++) Q(38 + pw * k / 4 - 1, 38 + pw * k / 4 + 1, py + 2, 14, 'rgba(10,4,30,.6)');
      this.txt(full ? 'SUPER READY' : 'POWER ' + bars, M(34), 656, full ? 26 : 22, full ? ['#fff', pul > 0.5 ? '#ffd040' : '#ff9030'] : bars ? '#a0e8ff' : '#d4c8ec', i ? 'right' : 'left'); this.prompt(w, f, i);
      const c = this.cshow[i]; if (c) { const a = 1 - c.out / 40, k = 1 + Math.max(0, 5 - c.t) * 0.13, y = 206; this.txt(String(c.n), M(40), y, 104, ['#fff', '#ffe060', '#ff7a20'], i ? 'right' : 'left', { k, a, deep: 5 }); const nx = 40 + (c.n > 9 ? 108 : 60); this.txt('HITS', M(nx + 14), y + 6, 46, '#fff', i ? 'right' : 'left', { a, deep: 3 }); this.txt(c.d + ' damage', M(nx + 12), y + 46, 24, '#ffd8a0', i ? 'right' : 'left', { a, body: 1 }); }
    });
    this.poly([[588, 14], [692, 14], [676, 94], [604, 94]], '#12081c'); this.poly([[593, 18], [687, 18], [672, 90], [608, 90]], this.vgrad(18, 72, '#c8283c', '#701428'), '#f6ecd0', 3); const s = Math.ceil(w.clock / 60); this.txt(tr ? '\u221e' : String(s).padStart(2, '0'), 640, 53, tr ? 54 : 58, s <= 10 ? ['#fff', '#ff7050'] : ['#fff', '#ffe08a'], 'center', { it: 0 });
    for (const p of this.floats) { const q = Math.min(1, p.t / 5), a = Math.min(1, (p.life - p.t) / 10), x = p.side ? 1256 + (1 - q) * 200 : 24 - (1 - q) * 200; this.txt(p.s, x, p.big ? 338 : 300, 34, p.col, p.side ? 'right' : 'left', { a }); }
    const b = this.banner; if (b && this.dark < 1) { const q = 1 - Math.pow(1 - Math.min(1, b.t / 8), 3), a = Math.min(1, (80 - b.t) / 12), n = b.side ? -1 : 1, x = b.side ? 1280 - 520 * q : -60 - 460 * (1 - q); u.globalAlpha = a; this.slant(x, 332, 560, 62, '#12081c'); this.slant(x, 337, 556, 52, b.c); this.slant(x, 337, 556, 14, 'rgba(255,255,255,.28)'); u.globalAlpha = 1; this.txt(b.s, b.side ? x + 40 : x + 536, 364, 44, '#fff', b.side ? 'left' : 'right', { a, deep: 3 }); }
    if (this.cut) this.drawCut(); if (tr && this.mode === 'fight' && !this.cut) this.drawTraining(); if (this.say) this.drawSay(this.say);
  },
  prompt(w, f, i) { // small reminders over a person's fighter
    if (this.mode !== 'fight' || w.phase !== 'fight' || this.ai[i] || i && this.opt.players !== 2 || this.dark > 0) return; const foe = w.f[1 - i], X = q => (q * PX - this.cam - this.view[0]) * 1280 / this.view[2], Y = q => (FLOOR - q * PX - this.view[1]) * 720 / this.view[3]; let s = '', x = f.x, y = f.y + 235;
    if (f.canBreak && foe.combo > 1) s = label('x', i) + ': BREAK COMBO'; else if (f.state === 'held' && foe.grabbing && !foe.move.slam && !foe.move.restand && foe.grabbing.t < 15) s = label('t', i) + ': BREAK THROW';
    else if (f.free || f.state === 'block') { const p = w.near(f); if (p && (f.free || p.type === 'vault')) { s = label('o', i) + (p.type === 'vault' ? ': LEAP AWAY' : ': THROW ' + PROPS[this.stageKey].name.toUpperCase()); if (f.meter < OBJ_COST) s = 'NEEDS 1 POWER'; x = p.x; y = p.type === 'vault' ? 120 : 95; if (Math.abs(p.x - f.x) < 60) y = f.y + 235; } }
    if (s) this.txt(s, clamp(X(x), 130, 1150), Math.max(150, Y(y)), 26, s === 'NEEDS 1 POWER' ? '#c8bcd8' : '#ffe890', 'center', { deep: 2 });
  },
  drawSay(y) { const q = Math.min(1, y.t / 9), e = 1 - Math.pow(1 - q, 3), out = Math.max(0, 1 - Math.max(0, y.t - y.life + 10) / 10), cy = 226; u.globalAlpha = 0.72 * out; const h = 150 * e; const d = u.createLinearGradient(0, 0, 1280, 0); d.addColorStop(0, 'rgba(18,6,30,0)'); d.addColorStop(0.25, '#12061e'); d.addColorStop(0.75, '#12061e'); d.addColorStop(1, 'rgba(18,6,30,0)'); u.fillStyle = d; u.fillRect(0, cy - h / 2, 1280, h); u.fillStyle = y.hot ? '#ff5a30' : '#ffc42c'; u.fillRect(640 - 560 * e, cy - h / 2, 1120 * e, 3); u.fillRect(640 - 560 * e, cy + h / 2 - 3, 1120 * e, 3); u.globalAlpha = 1; this.txt(y.s, 640, cy, 136, y.hot ? ['#fff', '#ffe060', '#ff7a20', '#c81c28'] : ['#fff', '#fff', '#ffd860'], 'center', { k: REDUCED ? 1 : 1 + (1 - e) * 1.4, a: q * out, deep: 8 }); if (y.sub && y.t > 26) this.txt(y.sub, 640, cy + 104, 46, '#fff', 'center', { a: out, deep: 3 }); },
  drawCut() { // the close-up when a super starts
    const { f, t } = this.cut, q = 1 - Math.pow(1 - Math.min(1, t / 9), 3), o = Math.max(0, (t - 40) / 12), n = f.side ? -1 : 1, off = n * (-(1 - q) * 1300 + o * o * 1400); u.save(); this.poly([[0, 170], [1280, 110], [1280, 470], [0, 530]].map(([x, y]) => [x + (o ? off * 0.0 : 0), 320 + (y - 320) * (q - o)]), f.c.ui, '#fff', 6); u.clip(); u.fillStyle = 'rgba(16,4,30,.55)'; u.fillRect(0, 0, 1280, 720); for (let i = 0; i < 26; i++) { u.fillStyle = i % 3 ? f.c.ui : '#fff'; u.globalAlpha = 0.35; u.fillRect(((i * 173 - n * t * 60) % 1700 + 1700) % 1700 - 300, 120 + i * 16, 300, 3 + i % 4 * 2); } u.globalAlpha = 1; u.imageSmoothingEnabled = false; u.drawImage(portrait(f.c.head, 300, 200, 4.4, 'yell', f.alt, f.face), (f.face > 0 ? 100 : 580) + off, 116, 600, 400); u.imageSmoothingEnabled = true; u.restore(); this.txt(f.move && f.move.super ? f.move.name : f.c.super.name, f.face > 0 ? 1220 - (1 - q) * 500 : 60 + (1 - q) * 500, 452, 84, ['#fff', '#fff', f.c.ui], f.face > 0 ? 'right' : 'left', { deep: 6, a: 1 - o });
  },
  drawTraining() { const f = this.world.a, L = f.c.combos, x0 = 262, y0 = 108, w = 256; this.slant(x0 - 22, y0 - 6, w * 3 + 4, 114, 'rgba(16,6,28,.72)', 0.1); L.forEach((c, i) => { const x = x0 + (i % 3) * w, y = y0 + 12 + Math.floor(i / 3) * 53, on = f.chain && c.seq.startsWith(f.chain), ok = this.done[c.name]; this.txt(c.name + (ok ? '  \u2713' : ''), x, y, 22, ok ? '#80f090' : on ? '#ffd860' : '#fff', 'left', { body: 1, line: 0, it: 0 }); const e = this.seq(c.seq, x, y + 13, on ? f.chain.length : 0); this.txt(levels(c), e + 6, y + 25, 17, '#c8bcd8', 'left', { body: 1, line: 0, it: 0 }); }); },
  seq(s, x, y, lit = 0, k = 1) { for (let i = 0; i < s.length; i++) { const c = s[i], b = c.toLowerCase(), on = i < lit; if (c < 'a') { this.txt('\u2193', x + 7 * k, y + 11 * k, 20 * k, '#fff', 'center', { body: 1, line: 0, it: 0 }); x += 15 * k; } u.fillStyle = on ? '#fff' : b === 'p' ? '#e89a1c' : '#d83038'; u.beginPath(); u.arc(x + 11 * k, y + 11 * k, 11 * k, 0, 7); u.fill(); this.txt(c.toUpperCase(), x + 11 * k, y + 11 * k, 15 * k, on ? '#12081c' : '#fff', 'center', { line: 0, it: 0 }); x += 27 * k; } return x; },

  // ---------- screens ----------
  drawRows(x, y, w = 420, gap = 58, al = 'left') { this.hot = []; if (!this.rows) return; this.rows.forEach((r, i) => { const on = i === this.sel, yy = y + i * gap, s = typeof r[0] === 'function' ? r[0]() : r[0], h = gap - 12; this.slant(x, yy, w, h, on ? this.vgrad(yy, h, '#ff6a3c', '#d01c34') : 'rgba(18,8,32,.82)', 0.28, on ? '#fff' : 'rgba(255,255,255,.18)', on ? 3 : 1.5); this.txt(r[2] ? `\u2039  ${s}  \u203a` : s, al === 'center' ? x + w / 2 + 6 : x + 34, yy + h / 2, 26, on ? '#fff' : '#d8cce8', al, { line: on ? 4 : 0 }); this.hot.push([x, yy, w + 14, gap, i]); }); },
  logo(x, y, k = 1, al = 'left') { this.txt('PIXEL', x, y, 120 * k, ['#fff', '#ffe890', '#ffb020'], al, { deep: 9 * k, edge: '#2a0818' }); this.txt('FURY', x + (al === 'left' ? 40 * k : 0), y + 134 * k, 156 * k, ['#ffe060', '#ff7a20', '#d01c34'], al, { deep: 11 * k, edge: '#2a0818' }); },
  back(key, dim) { const S = STAGES[key]; if (!S.sky) S.build(); this.bt = (this.bt || 0) + 1; const c = CAM_MAX / 2 + Math.sin(performance.now() / 9000) * CAM_MAX * 0.4, t = Math.floor(performance.now() / TICK); drawStage(g, S, c, t, null); S.front(g, c, t); g.fillStyle = `rgba(14,5,28,${dim})`; g.fillRect(0, 0, SW, SH); drawVignette(g); },
  hint(s) { u.fillStyle = 'rgba(12,4,22,.8)'; u.fillRect(0, 680, 1280, 40); this.txt(s, 640, 700, 22, '#e4d8f4', 'center', { body: 1, line: 0, it: 0 }); },
  draw() {
    const M = this.mode; this.hot = []; if (this.was !== M) { this.was = M; document.body.classList.toggle('play', M === 'fight'); } u.setTransform(cv.width / 1280, 0, 0, cv.height / 720, 0, 0);
    if (M === 'title') { this.drawFight(); u.fillStyle = 'rgba(12,4,26,.38)'; u.fillRect(0, 0, 1280, 720); this.logo(640, 170, 1.15, 'center'); if (this.t % 70 < 48) this.txt(TOUCH ? 'TAP TO START' : 'PRESS ENTER', 640, 560, 48, '#fff', 'center', { deep: 3 }); this.hot = [[0, 0, 1280, 720, 0]]; }
    else if (M === 'menu') { this.back(this.opt.stage === 'auto' ? 'harbor' : this.opt.stage, 0.42); const id = ROSTER[Math.floor(performance.now() / 4000) % ROSTER.length], p = Math.min(1, performance.now() % 4000 / 260), e = 1 - Math.pow(1 - p, 3); g.save(); g.globalAlpha = 0.9; g.fillStyle = CHARS[id].ui; g.beginPath(); g.moveTo(420, 0); g.lineTo(640, 0); g.lineTo(640, 360); g.lineTo(330, 360); g.fill(); g.clip(); g.globalAlpha = 1; g.drawImage(portrait(id, 330, 350, 5.6, '', 0, -1), Math.round(330 + (1 - e) * 200), 14); g.restore(); this.show(); this.logo(70, 92, 0.8); this.drawRows(70, 278, 440, 57); this.hint(TOUCH ? 'Tap a choice' : `Arrows or WASD to move, Enter to choose.   M: sound ${Sound.muted ? 'off' : 'on'}`); }
    else if (M === 'help') this.drawHelp(); else if (M === 'select') this.drawSelect(); else if (M === 'vs') this.drawVs();
    else { this.drawFight(); if (M !== 'result') this.drawHud(); if (M === 'pause') { u.fillStyle = 'rgba(12,4,26,.7)'; u.fillRect(0, 0, 1280, 720); this.txt('PAUSED', 640, 170, 100, ['#fff', '#ffd860'], 'center', { deep: 6 }); this.drawRows(430, 260, 420, 60, 'center'); } if (M === 'moves') this.drawMoves(); if (M === 'result') this.drawResult(); }
  },
  drawHelp() {
    this.back('station', 0.76); this.show(); const b = { body: 1, line: 0, it: 0 }, two = this.page === 1; this.txt(two ? 'FIGHT LIKE A PRO' : 'HOW TO PLAY', 60, 52, 58, ['#fff', '#ffd860'], 'left', { deep: 4 });
    const table = (T, X, y0, gap) => T.forEach((r, i) => { const y = y0 + i * gap, head = !two && !i; if (!head) { u.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.2)'; u.fillRect(60, y - gap / 2, 1160, gap); } r.forEach((s, k) => this.txt(s, X[k], y, 25, head ? '#90d8ff' : k ? '#fff' : '#ffd860', 'left', b)); });
    if (!two) { table([['', 'Player 1', 'Player 2', 'Controller'], ['Move', 'A  D', '\u2190  \u2192', 'Stick'], ['Jump, crouch', 'W, S', '\u2191, \u2193', 'Stick, A'], ['Punch', 'F', 'J', 'X'], ['Kick', 'G', 'K', 'Y'], ['Block (hold)', 'T', 'I', 'LB'], ['Special', 'H', 'L', 'B'], ['Super', 'R', 'U', 'RB'], ['Throw', 'E', 'O', 'LT'], ['Use an object', 'Q', ';', 'RT']], [80, 420, 700, 980], 112, 34); ['Special, forward + Special and down + Special are three different moves.', 'Combo: press the next button as each hit lands. Training shows every combo.'].forEach((s, i) => this.txt(s, 80, 484 + i * 34, 25, '#fff', 'left', b)); }
    else table([['Amplify', 'Press Special again during a special. It launches, hurts more, stuns or switches sides. Costs 1 power.'], ['Combo breaker', 'Press Super while you are being hit. Costs 3 power. You cannot break a super.'], ['Launcher', 'Ends some combos, a different one for each fighter. Hold up to jump after them.'], ['Jump punch', 'Jump straight up and punch. It launches.'], ['Overhead', 'Inside combos, or any jump attack. Must be blocked standing.'], ['Combo throw', 'Press Throw in the middle of a combo to stand them up, then keep going. Once a combo. Costs 1 power.'], ['Low', 'Down + Kick. Must be blocked crouching.'], ['Mid', 'Kicks and most specials. Any block works, but crouching does not avoid them.'], ['High', 'Standing punches. Crouch and they miss you. Combos mix all of these, so watch each hit.'], ['Throw', 'Beats blocking. Hold back to throw behind you.'], ['Throw break', 'Press Throw as soon as you are grabbed.'], ['Dash', 'Tap forward or back twice. Forward dashes can turn into an attack.'], ['Objects', 'Throw the glowing one at your opponent, or leap out of the corner. Costs 1 power.'], ['Flawless block', 'Press block just before the hit: no damage, and the attacker is open. Hit back!'], ['Punish', 'Special moves leave the attacker open when you block them. That is your turn.']], [80, 290], 102, 33);
    this.drawRows(440, two ? 598 : 578, 400, 56, 'center');
  },
  drawSelect() {
    const two = this.opt.players === 2, tr = this.opt.training, who = tr && this.lock[0] ? 1 : 0, A = ROSTER[this.cur[0]], Bk = ROSTER[this.cur[1]], cA = CHARS[A], cB = CHARS[Bk], both = two || who; this.back(this.stageOf(both ? Bk : A), 0.6);
    const pan = (c, n) => { g.save(); g.globalAlpha = 0.85; g.fillStyle = c.ui; g.beginPath(); if (n) { g.moveTo(640, 0); g.lineTo(424, 0); g.lineTo(504, 360); g.lineTo(640, 360); } else { g.moveTo(0, 0); g.lineTo(216, 0); g.lineTo(136, 360); g.lineTo(0, 360); } g.closePath(); g.fill(); g.globalAlpha = 1; g.clip(); };
    const slide = [0, 1].map(n => { const k = 's' + n; if (this[k] !== this.cur[n]) { this[k] = this.cur[n]; this[k + 't'] = performance.now(); } return Math.pow(1 - Math.min(1, (performance.now() - this[k + 't']) / 200), 3) * 90; }), same = A === Bk ? 1 : 0;
    pan(cA, 0); g.drawImage(portrait(A, 270, 330, 5, this.lock[0] ? 'yell' : ''), Math.round(-54 - slide[0]), 30); g.restore(); if (both) { pan(cB, 1); g.drawImage(portrait(Bk, 270, 330, 5, this.lock[1] ? 'yell' : '', same, -1), Math.round(424 + slide[1]), 30); g.restore(); } this.show();
    this.txt(two ? 'CHOOSE YOUR FIGHTERS' : who ? 'CHOOSE A PARTNER' : 'CHOOSE YOUR FIGHTER', 640, 44, 50, ['#fff', '#ffd860'], 'center', { deep: 4 }); const nm = (c, x, al) => { this.txt(c.name, x, 610, c.name.length > 6 ? 72 : 96, ['#fff', '#fff', c.ui], al, { deep: 6 }); this.txt(c.style + '  /  ' + c.from, x + (al === 'left' ? 4 : -4), 668, 24, '#fff', al, { body: 1, line: 5 }); }; nm(cA, 36, 'left'); if (both) nm(cB, 1244, 'right');
    ROSTER.forEach((id, i) => { const c = CHARS[id], w = 112, h = both ? 66 : 76, C = both ? 4 : 6, R = Math.floor(i / C), x = (both ? 412 : 448) + i % C * 122 - R * (both ? 10 : 11), y = (both ? 176 : 78) + R * (h + 6), q = [[x + 15, y], [x + 15 + w, y], [x + w, y + h], [x, y + h]]; this.poly(q, this.vgrad(y, h, c.ui, '#1c0e30')); u.save(); this.poly(q); u.clip(); u.imageSmoothingEnabled = false; u.drawImage(portrait(id, 66, 62, 1.9), x - 4, y - 14, 132, 124); u.imageSmoothingEnabled = true; u.restore(); this.poly(q, null, '#12081c', 6); this.poly(q, null, '#f6ecd0', 2); this.hot.push([x, y, w + 8, h, i]); });
    ROSTER.forEach((id, i) => { const [x, y, w, h] = this.hot[i], q = [[x + 15, y], [x + 7 + w, y], [x + w - 8, y + h], [x, y + h]];
      for (const n of [0, 1]) if (this.cur[n] === i && (n === 0 || both)) { const on = this.lock[n] || performance.now() % 400 < 280, col = n ? '#40b0ff' : '#ff4040'; if (on) this.poly(q.map(([a, b]) => [a + (a > x + 60 ? 1 : -1) * (n ? 7 : 3), b + (b > y + 40 ? 1 : -1) * (n ? 7 : 3)]), null, col, 5); this.txt(two ? 'P' + (n + 1) : n ? 'CPU' : 'YOU', x + (n ? w - 24 : 24), y + h - 14, 22, col, 'center', { line: 5 }); } });
    if (!both) { const c = cA, x = 560, b = { body: 1, line: 0, it: 0 }; u.fillStyle = 'rgba(14,5,28,.8)'; this.slant(486, 246, 760, 396, 'rgba(14,5,28,.82)', 0.12); ['Special', '\u2192 + Special', '\u2193 + Special', 'Super'].forEach((k, i) => { const y = 276 + i * 34; this.txt(k, x, y, 23, i === 3 ? '#ff80b0' : '#ffd860', 'left', b); this.txt([c.specials.s, c.specials.f, c.specials.d, c.super][i].name, x + 130, y, 24, '#fff', 'left', b); }); c.combos.forEach((q, i) => { const y = 424 + i * 35; this.seq(q.seq, x, y - 11); this.txt(q.name, x + 160, y, 23, '#fff', 'left', b); this.txt(levels(q), x + 330, y, 21, '#c8bcd8', 'left', b); }); const st = c.stats; ['Power', 'Speed', 'Health'].forEach((s, i) => { const y = 280 + i * 46; this.txt(s, 980, y, 23, '#d8cce8', 'left', b); for (let k = 0; k < 5; k++) this.slant(978 + k * 42, y + 15, 34, 12, k < st[i] ? c.ui : 'rgba(255,255,255,.14)'); }); }
    else if (two) { this.txt('P1: WASD, F to choose', 640, 432, 26, '#ff9c94', 'center', { body: 1 }); this.txt('P2: arrows, J to choose', 640, 466, 26, '#90d0ff', 'center', { body: 1 }); this.txt('Stage: ' + STAGES[this.stageOf(Bk)].title, 640, 510, 28, '#ffd860', 'center', { body: 1 }); }
    this.hint(TOUCH ? 'Tap a fighter, then tap again to choose' : 'Arrows to look, Enter to choose, Esc to go back');
  },
  drawVs() {
    const W = this.warm = this.warm || [...['fire', 'ice', 'wave', ...Object.entries({ nyx: 'dark', ren: 'mind', kaen: 'hell' }).filter(([k]) => this.pair.includes(k)).map(q => q[1])].flatMap(p => ['hit', 'heavy', 'huge', 'ring', 'slash'].map(k => () => FX[k](p))), () => FX.guard('block'), () => FX.guard('gold'), () => FX.ring('dust'), () => FX.puff(), () => FX.wave(), () => FX.tsunami(), () => FX.wave('fire'), () => FX.tsunami('fire'), () => FX.pillar(), ...(this.pair.includes('kaen') ? [() => FX.pillar('hell'), () => FX.wave('hell'), () => FX.puff('hell')] : []), ...(this.pair.includes('sora') ? [() => FX.slash('jade'), () => FX.ring('jade')] : []), () => FX.puff('dark'), () => FX.puff('steam'), () => FX.ring('gold'), () => FX.ring('dark'), () => FX.rock(0), () => FX.rock(1), () => propArt(this.stageOf(this.pair[1])), () => FX.heavy('block'), () => portrait(this.pair[0], 300, 200, 4.4, 'yell', 0, 1), () => portrait(this.pair[1], 300, 200, 4.4, 'yell', this.pair[0] === this.pair[1] ? 1 : 0, -1)]; if (this.t > 26 && W.length) W.shift()(); // paint effects now, so nothing stutters in the fight
    const SG = STAGES[this.stageOf(this.pair[1])]; if (this.t === 24 && !SG.sky) SG.build(); const [a, b] = this.pair.map(i => CHARS[i]), s = Math.pow(1 - Math.min(1, this.t / 16), 3) * 340, same = this.pair[0] === this.pair[1] ? 1 : 0, t = this.t;
    g.fillStyle = a.ui; g.fillRect(0, 0, SW, SH); g.fillStyle = b.ui; g.beginPath(); g.moveTo(370, 0); g.lineTo(640, 0); g.lineTo(640, 360); g.lineTo(270, 360); g.fill(); g.fillStyle = 'rgba(16,4,30,.45)'; g.fillRect(0, 0, SW, SH); g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 30; i++) { const L = i % 2, x = (hash(i) * 700 + t * 11 * (0.5 + hash(i + 5))) % 760 - 120; g.fillRect(L ? 640 - x : x, i * 12, 110, 2 + i % 3); }
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(367, 0); g.lineTo(267, 360); g.lineTo(0, 360); g.clip(); g.drawImage(portrait(this.pair[0], 340, 340, 6, 'yell'), Math.round(-24 - s), 20); g.restore(); g.save(); g.beginPath(); g.moveTo(373, 0); g.lineTo(640, 0); g.lineTo(640, 360); g.lineTo(273, 360); g.clip(); g.drawImage(portrait(this.pair[1], 340, 340, 6, 'yell', same, -1), Math.round(324 + s), 20); g.restore(); g.fillStyle = '#fff'; for (let y = 0; y < 360; y++) g.fillRect(Math.round(367 - y / 3.6), y, 6, 1); drawVignette(g); this.show();
    this.txt(a.name, 40 - s * 2, 640, a.name.length > 6 ? 90 : 124, ['#fff', '#fff', a.ui], 'left', { deep: 7 }); this.txt(b.name, 1240 + s * 2, 640, b.name.length > 6 ? 90 : 124, ['#fff', '#fff', b.ui], 'right', { deep: 7 }); if (t > 14) this.txt('VS', 640, 350, 200, ['#fff', '#ffe060', '#ff7a20', '#c81c28'], 'center', { deep: 10, k: 1 + Math.max(0, 22 - t) * 0.16 }); this.txt(SG.title + (this.opt.players === 1 && !this.opt.training ? `   /   Fight ${this.rung + 1} of ${this.ladder.length}` : ''), 640, 40, 28, '#fff', 'center', { body: 1, line: 6 });
  },
  drawMoves() {
    const c = this.world.f[this.page].c, b = { body: 1, line: 0, it: 0 }; u.fillStyle = 'rgba(12,4,26,.9)'; u.fillRect(0, 0, 1280, 720); u.imageSmoothingEnabled = false; u.globalAlpha = 0.35; u.drawImage(portrait(c.head, 300, 330, 5), 760, 60, 600, 660); u.globalAlpha = 1; u.imageSmoothingEnabled = true; this.txt(c.name, 80, 72, 80, ['#fff', c.ui], 'left', { deep: 5 }); this.txt('\u2190 \u2192 to see the other fighter', 84, 128, 23, '#d8cce8', 'left', b);
    const L = [['Special', c.specials.s], ['\u2192 + Special', c.specials.f], ['\u2193 + Special', c.specials.d]].flatMap(([k, q]) => [[k, q.name], ['   Again, 1 power', q.amp.name + '  (' + TAG[q.amp.effect].toLowerCase() + ')', 1]]);
    [...L, ['Super', c.super.name + '  (4 power)'], ['Launcher', c.lifts.map(q => q.name).join(', ')], ['Jump, Punch', 'LAUNCHES  (straight up only)'], ['Throw', 'forward, or with \u2190 behind you'], ['Throw in a combo', 'STANDS THEM UP  (1 power)'], ['Super when hit', 'COMBO BREAKER  (3 power)']].forEach(([k, n, a], i) => { this.txt(k, 84, 166 + i * 36.5, 26, a ? '#80d8ff' : '#ffd860', 'left', b); this.txt(n, 276, 166 + i * 36.5, 26, a ? '#80d8ff' : '#fff', 'left', b); });
    c.combos.forEach((q, i) => { this.seq(q.seq, 660, 178 + i * 60, 0, 1.3); this.txt(q.name, 850, 182 + i * 60, 28, '#fff', 'left', { deep: 1 }); this.txt(q.levels.join(', '), 852, 209 + i * 60, 21, '#d8cce8', 'left', b); if (q.move.launch) this.txt('LAUNCHES', 1210, 184 + i * 60, 23, '#ffb040', 'right', b); }); this.txt('\u2193 means crouch. \u2190 means away from your opponent.', 660, 556, 23, '#d8cce8', 'left', b); this.txt('Block low hits crouching and overhead hits standing.', 660, 584, 23, '#d8cce8', 'left', b); this.drawRows(500, 620, 280, 60, 'center');
  },
  drawResult() {
    const f = this.winner, two = this.opt.players === 2, q = 1 - Math.pow(1 - Math.min(1, this.t / 22), 3); u.fillStyle = `rgba(12,4,26,${0.6 * q})`; u.fillRect(0, 0, 1280, 720); u.globalAlpha = 0.92; this.poly([[-10, 90], [620 * q, 90], [470 * q, 720], [-10, 720]], f.c.ui); u.globalAlpha = 1; u.save(); u.clip(); u.imageSmoothingEnabled = false; u.drawImage(portrait(f.c.head, 300, 320, 5.2, this.t % 90 < 50 ? 'yell' : '', f.alt), -60 - (1 - q) * 500, 80, 600, 640); u.imageSmoothingEnabled = true; u.restore();
    this.txt(this.champ ? 'CHAMPION!' : two ? `PLAYER ${f.side + 1} WINS` : f.side ? 'YOU LOSE' : 'YOU WIN', 640, 190, 116, f.side && !two ? ['#fff', '#b8c0e0'] : ['#fff', '#ffe060', '#ff7a20'], 'left', { deep: 7, k: 1 + (1 - q) * 0.5 }); this.txt(`\u201c${f.c.quote[0] + f.c.quote.slice(1).toLowerCase()}\u201d`, 646, 284, 32, '#fff', 'left', { body: 1, line: 5 }); this.txt(this.champ ? 'You beat every fighter.' : `${f.c.name[0] + f.c.name.slice(1).toLowerCase()} wins ${f.wins} to ${this.world.f[1 - f.side].wins}`, 646, 328, 28, '#ffd8a0', 'left', { body: 1, line: 5 }); this.drawRows(620, 400, 460, 66);
  },
};
// ---------- keyboard, controllers, mouse and touch ----------
let TOUCH = matchMedia('(pointer: coarse)').matches;
const MENU_OF = { l: 'l', r: 'r', u: 'u', d: 'd', p: 'ok', k: 'ok', s: 'back', start: 'ok', b: 'back' };
function press(who, k, src, on) { // every kind of button ends up here
  if (!on) { pads.forEach(p => k !== 'start' && p.set(k, src, false)); return; }
  Sound.init();
  if (G.mode === 'fight') { if (k === 'start') return G.pause(); return pads[G.opt.players === 2 ? who : 0].set(k, src, true); }
  if (MENU_OF[k]) G.menuKey(MENU_OF[k], who);
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(Arrow|Space|Enter|Numpad|Backspace)/.test(e.code)) e.preventDefault();
  if (e.repeat) return; padUsed = false; Sound.init();
  if (e.code === 'KeyM') return (Sound.toggle(), G.save());
  if (e.code === 'Escape' || e.code === 'KeyP') return G.mode === 'fight' ? G.pause() : G.menuKey('back');
  if (G.mode !== 'fight' && (e.code === 'Enter' || e.code === 'Space')) return G.menuKey('ok', G.mode === 'select' && G.opt.players === 2 && G.lock[0] ? 1 : 0);
  const two = KEYS2[e.code]; const k = KEYS1[e.code] || two; if (k) press(two ? 1 : 0, k, e.code, true);
});
addEventListener('keyup', e => { const k = KEYS1[e.code] || KEYS2[e.code]; if (k) press(0, k, e.code, false); });
addEventListener('blur', () => { pads.forEach(p => p.clear()); if (G.mode === 'fight') G.pause(); });
cv.addEventListener('pointerdown', e => {
  window.focus(); cv.focus(); Sound.init(); const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1280, y = (e.clientY - r.top) / r.height * 720;
  const h = (G.hot || []).find(([a, b, w, hh]) => x >= a && x < a + w && y >= b && y < b + hh);
  if (!h) { if (G.mode === 'vs') G.menuKey('ok'); return; }
  if (G.mode === 'select') { const two = G.opt.players === 2, who = (two || G.opt.training) && G.lock[0] ? 1 : 0; if (G.lock[who]) return; if (G.cur[who] === h[4]) G.menuKey('ok', who); else { G.cur[who] = h[4]; Sound.blip(0); } return; }
  if (G.rows) { G.sel = h[4]; if (G.rows[h[4]][2] && x < G.hot[G.sel][0] + G.hot[G.sel][2] / 2) { G.rows[h[4]][1](-1); return Sound.blip(0); } } G.menuKey('ok');
});
cv.addEventListener('pointermove', e => { if (!G.rows || e.pointerType !== 'mouse') return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1280, y = (e.clientY - r.top) / r.height * 720, h = G.hot.find(([a, b, w, hh]) => x >= a && x < a + w && y >= b && y < b + hh); if (h) G.sel = h[4]; });

const useTouch = () => { TOUCH = true; document.body.classList.add('touch'); fit(); };
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') useTouch(); });
document.querySelectorAll('#touch button').forEach(b => {
  const off = () => { b.classList.remove('on'); press(0, b.dataset.k, 'touch', false); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); press(0, b.dataset.k, 'touch', true); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, off);
});
{
  const s = document.getElementById('stick'), knob = s.firstElementChild; let on = new Set();
  const move = e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, now = new Set(); if (x < -0.3) now.add('l'); if (x > 0.3) now.add('r'); if (y < -0.45) now.add('u'); if (y > 0.4) now.add('d'); knob.style.transform = `translate(${clamp(x, -1, 1) * 36}px,${clamp(y, -1, 1) * 36}px)`; for (const k of now) if (!on.has(k)) press(0, k, 'stick', true); for (const k of on) if (!now.has(k)) press(0, k, 'stick', false); on = now; };
  const end = () => { for (const k of on) press(0, k, 'stick', false); on = new Set(); knob.style.transform = ''; };
  s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); move(e); }); s.addEventListener('pointermove', e => { if (s.hasPointerCapture(e.pointerId)) move(e); }); s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
}
const padWas = {};
function pollPads() {
  let list = []; try { list = [...navigator.getGamepads()].filter(p => p && p.connected); } catch (e) { /* controllers not allowed here */ }
  list.forEach((p, n) => {
    const now = new Set(), was = padWas[p.index] || new Set(), who = G.opt.players === 2 ? Math.min(1, n) : 0;
    for (const b in PADMAP) if (p.buttons[b] && (p.buttons[b].pressed || p.buttons[b].value > 0.4)) now.add(PADMAP[b] === 'u' && b === '0' ? 'A' : PADMAP[b]);
    const x = p.axes[0] || 0, y = p.axes[1] || 0; if (x < -0.42) now.add('l'); if (x > 0.42) now.add('r'); if (y < -0.6) now.add('u'); if (y > 0.5) now.add('d');
    for (const k of now) if (!was.has(k)) { padUsed = true; if (k === 'A') G.mode === 'fight' ? press(who, 'u', 'padA' + p.index, true) : G.menuKey('ok', who); else press(who, k, 'pad' + p.index, true); }
    for (const k of was) if (!now.has(k)) press(who, k === 'A' ? 'u' : k, (k === 'A' ? 'padA' : 'pad') + p.index, false);
    padWas[p.index] = now;
  });
}

function fit() { // the canvas is a whole number of times larger than the pixel art, so every pixel stays square
  const d = devicePixelRatio || 1, W = innerWidth, H = innerHeight, k = Math.min(W / 1280, H / 720), n = clamp(Math.ceil(k * d * 2 - 0.05), 2, 4); if (cv.width !== n * SW) { cv.width = n * SW; cv.height = n * SH; } cv.style.width = 1280 * k + 'px'; cv.style.height = 720 * k + 'px';
}
addEventListener('resize', fit); if (TOUCH) useTouch(); fit();

let last = performance.now(); G.acc = 0; G.go('title');
function frame(now) {
  requestAnimationFrame(frame); pollPads(); const dt = Math.min(100, now - last); if (G.mode === 'fight') Look.watch(now - last); last = now;
  G.acc += dt * (G.slow > 0 && G.mode !== 'pause' ? 0.35 : 1); let n = 0; while (G.acc >= TICK && n++ < 7) { G.acc -= TICK; G.tick(); } if (n >= 7) G.acc = 0; G.draw();
}
requestAnimationFrame(frame);

try { document.fonts.load('20px Anton'); document.fonts.load('600 20px "Barlow Condensed"'); } catch (e) { /* the page still works with system fonts */ }
