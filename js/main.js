// The game itself: moving between screens, the towers, the steps of a fight and the effects that follow every hit.
const cv = document.getElementById('game'), u = cv.getContext('2d'); // the screen, laid out as 1280 x 720
const wcv = mkCanvas(SW * HD, SH * HD), g = wcv.getContext('2d'); g.scale(HD, HD); // the drawn world, laid out as 640 x 360
const TICK = 1000 / 60;
let TOUCH = matchMedia('(pointer: coarse)').matches;
Look.on = !!SET.look; Look.init(); Sound.muted = !!SET.muted;

const HUE = { kaito: 'wave', zara: 'gold', bruno: 'gold', volt: 'ice', nyx: 'dark', ember: 'fire', rivet: 'gold', goh: 'gold', ren: 'mind', sora: 'jade', kaen: 'hell', morvane: 'gold' }, SWEEP = { zara: '#ffc040', bruno: '#ff8050', volt: '#60d0ff', kaito: '#70d8f0', morvane: '#f0b840' }; // colours of each fighter's energy
const PALGLOW = { fire: '#ff8030', ice: '#50b0ff', wave: '#30d8e8', gold: '#ffd860', dark: '#a060ff', mind: '#7080ff', hell: '#ff4060', jade: '#40e0a0', block: '#70a0ff', dust: '#c8a880', steam: '#c8d8e0' };
const LEVEL_NAME = { easy: 'EASY', normal: 'NORMAL', hard: 'HARD', expert: 'EXPERT' };
// The towers: how many fights before the last one, and how good the opponents are at the bottom, in the middle and at the top.
const TOWERS = {
  novice: { name: 'NOVICE TOWER', fights: 5, level: ['easy', 'easy', 'normal'], ui: '#48b06c', note: 'Learn the ropes' },
  warrior: { name: 'WARRIOR TOWER', fights: 7, level: ['normal', 'normal', 'hard'], ui: '#e0a028', note: 'A fair fight' },
  master: { name: 'MASTER TOWER', fights: 9, level: ['hard', 'hard', 'expert'], ui: '#d83848', note: 'No mercy' },
};
const TOWER_KEYS = Object.keys(TOWERS);
const cased = s => s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (m, a, b) => a + b.toUpperCase());

const G = {
  mode: 'title', t: 0, sel: 0, rows: null, opt: { mode: 'tower' }, cur: [0, 1], lock: [false, false], world: null, views: [], tower: null,
  grit: [], pv: [[0, 0], [0, 0]], fx: [], floats: [], bits: [], lights: [], cshow: [null, null], zoom: 1, fx0: 320, fy0: 200, cut: null, names: [null, null], koAt: null, shake: 0, flash: 0, dark: 0, lag: [1, 1], slow: 0, done: {}, dummy: 0,
  get two() { return this.opt.mode === 'two'; }, get tr() { return this.opt.mode === 'training'; },
  get people() { return SET.boss ? [...ROSTER, BOSS] : ROSTER; }, // who can be chosen

  // ---------- moving between screens ----------
  go(mode) { this.mode = mode; this.t = 0; this.sel = 0; this.rows = null; this.waitKey = null; pads.forEach(p => p.clear()); this[mode + 'Open'] && this[mode + 'Open'](); },
  titleOpen() { Sound.play('menu'); this.demo(); },
  demo() { const a = ROSTER[Math.floor(Math.random() * ROSTER.length)], b = ROSTER.filter(r => r !== a)[Math.floor(Math.random() * (ROSTER.length - 1))]; this.setWorld(a, b, {}, CHARS[b].stage); this.ai = [new AI('hard'), new AI('hard')]; this.world.phase = 'fight'; this.world.events = []; },
  menuOpen() {
    Sound.play('menu'); const start = m => () => { this.opt.mode = m; this.go('select'); };
    this.rows = [['TOWERS', start('tower'), 'Climb, fight by fight, to the ruler at the top'], ['VERSUS COMPUTER', start('cpu'), 'One fight against anyone, anywhere'], ['VERSUS 2 PLAYERS', start('two'), 'Two people on this device'], ['TRAINING', start('training'), 'Practice every string and special'],
      ['MOVE LISTS', () => { this.listOf = this.cur[0]; this.listBack = () => this.go('menu'); this.go('moves'); }, 'What everybody can do'], ['HOW TO PLAY', () => this.go('help'), 'The rules in three short pages'], ['SETTINGS', () => { this.setBack = () => this.go('menu'); this.go('settings'); }, 'Change buttons, sound, picture and difficulty']];
  },
  selectOpen() { this.lock = [false, false]; this.after = 0; this.cur = this.cur.map(i => Math.min(i, this.people.length - 1)); Sound.play('menu'); },
  picked() { this.pair = this.cur.map(i => this.people[i]); this.go(this.opt.mode === 'tower' ? 'tower' : 'stage'); },
  towerOpen() { this.rows = TOWER_KEYS.map(k => [TOWERS[k].name, () => this.enter(k)]); this.sel = 1; },
  enter(key) { // builds a new tower
    const me = this.pair[0], T = TOWERS[key], foes = ROSTER.filter(r => r !== me).sort(() => Math.random() - 0.5).slice(0, T.fights); this.tower = { key, me, foes: [...foes, BOSS], at: 0, lost: 0, from: -1 }; this.go('climb');
  },
  climbOpen() { const T = this.tower; Sound.play(T.at === T.foes.length - 1 ? 'throne' : 'menu'); this.pair = [T.me, T.foes[T.at]]; },
  levelAt() { const T = this.tower, L = TOWERS[T.key].level; return T.at === T.foes.length - 1 ? L[2] : L[T.at < T.foes.length / 2 ? 0 : 1]; },
  stageKeys() { return Object.keys(STAGES).filter(k => !STAGES[k].hidden || SET.boss); },
  stageOpen() { this.stagePick = this.stagePick || 0; const K = this.stageKeys(); this.rows = K.map(k => [STAGES[k].title, () => { this.place = k; this.vs(); }]); this.sel = Math.max(0, K.indexOf(this.place || CHARS[this.pair[1]].stage)); },
  vs() { if (this.opt.mode === 'tower') this.place = CHARS[this.pair[1]].stage; this.go('vs'); Sound.play(null); Sound.super(); },
  fight() {
    const [a, b] = this.pair; this.setWorld(a, b, { training: this.tr }, this.place); this.done = {}; this.dummy = 0; this.lesson = 0; this.inputs = [];
    this.ai = [null, this.two || this.tr ? null : new AI(this.opt.mode === 'tower' ? this.levelAt() : SET.level)]; this.go('fight'); Sound.play(this.stageKey);
  },
  setWorld(a, b, opt, stage) { this.world = new World(a, b, opt); this.stageKey = stage; this.views = this.world.f.map(f => new FighterView(f, { ...STAGES[stage].light, line: pack([16, 9, 20]) })); this.bits = []; this.grit = []; this.lights = []; this.cshow = [null, null]; this.names = [null, null]; this.cut = this.koAt = null; this.zoom = 1; this.lag = [1, 1]; this.fx = []; this.floats = []; this.acc = 0; this.slow = 0; this.dark = 0; this.say = null; this.cam = CAM_MAX / 2; this.views.forEach(v => v.step(this.world)); },
  pause() {
    if (this.mode !== 'fight') return; this.mode = 'pause'; this.sel = 0; this.t = 0; pads.forEach(p => p.clear()); const back = () => { this.mode = 'fight'; this.pause(); }, list = i => () => { this.listOf = this.people.indexOf(this.world.f[i].id); if (this.listOf < 0) this.listOf = 0; this.listId = this.world.f[i].id; this.listBack = back; this.go('moves'); };
    this.rows = [['RESUME', () => this.resume()], ['MOVE LIST', list(0)]];
    if (this.tr) this.rows.push([() => 'PARTNER: ' + ['STANDS', 'BLOCKS', 'FIGHTS'][this.dummy], d => { this.dummy = (this.dummy + (d || 1) + 3) % 3; this.ai[1] = this.dummy === 2 ? new AI(SET.level) : null; }, '', 1], [() => 'PRACTICE: ' + this.lessons()[this.lesson].name, d => { const n = this.lessons().length; this.lesson = (this.lesson + (d || 1) + n) % n; }, '', 1]);
    this.rows.push(['SETTINGS', () => { this.setBack = back; this.go('settings'); }], ['START THE FIGHT AGAIN', () => this.fight()]);
    this.rows.push(this.opt.mode === 'tower' ? ['LEAVE THE TOWER', () => this.go('menu')] : ['CHOOSE FIGHTER', () => this.go('select')]); if (this.opt.mode !== 'tower') this.rows.push(['MAIN MENU', () => this.go('menu')]);
  },
  resume() { this.mode = 'fight'; this.rows = null; pads.forEach(p => p.clear()); },
  result(win) {
    const me = win.side === 0, T = this.opt.mode === 'tower' && this.tower; this.mode = 'result'; this.sel = 0; this.t = 0; this.winner = win; Sound.play(null); Sound.win(); this.rows = [];
    if (T && me) {
      if (T.at === T.foes.length - 1) { this.unlocked = !SET.boss; SET.boss = 1; const W = SET.towers[T.key] || (SET.towers[T.key] = {}); W[T.me] = 1; saveSettings(); this.rows = [['SEE THE ENDING', () => this.go('champion')]]; } else this.rows = [['CLIMB', () => { T.from = T.at++; this.go('climb'); }]];
    } else if (T) { T.lost++; this.rows = [['TRY AGAIN', () => this.vs()], ['CHOOSE ANOTHER FIGHTER', () => this.go('select')], ['MAIN MENU', () => this.go('menu')]]; } else this.rows = [['REMATCH', () => this.vs()], ['CHOOSE FIGHTER', () => this.go('select')], ['MAIN MENU', () => this.go('menu')]];
  },
  championOpen() { Sound.play('menu'); this.rows = [['MAIN MENU', () => this.go('menu')]]; },

  // ---------- training: one string or special at a time ----------
  lessons() { const c = this.world.a.c; if (this.lessonOf !== c) { this.lessonOf = c; this.lessonL = [...c.combos.map(q => ({ name: q.name, toks: q.toks, levels: q.levels, up: q.move.launch })), ...SLOTS.map(k => c.specials[k]).map(m => ({ name: m.name, key: m.key, note: m.note || '' }))]; } return this.lessonL; },
  learned(name) { if (!this.tr) return; const L = this.lessons(), i = L.findIndex(q => q.name === name); if (i < 0) return; const first = !this.done[name]; this.done[name] = 1; if (first && i === this.lesson) { this.nextLesson = 50; Sound.perfect(); } },

  // ---------- menu buttons: k is l r u d ok back prev next ----------
  menuKey(k, who = 0) {
    const M = this.mode; if (M === 'title') { if (k === 'ok') { Sound.blip(1); this.go('menu'); } return; }
    if (M === 'select') return this.selectKey(k, who);
    if (M === 'settings') return this.settingsKey(k);
    if (M === 'vs') { if (k === 'ok' && this.t > 20) this.fight(); return; }
    if (M === 'climb') { if (k === 'ok' && this.t > 20) { Sound.blip(1); this.vs(); } else if (k === 'back') this.go('menu'); return; }
    if (M === 'moves') { const n = this.people.length; if (k === 'back' || k === 'ok') { Sound.blip(0); this.listId = null; this.listBack(); } else { this.listId = null; this.listOf = (this.listOf + (k === 'l' || k === 'u' || k === 'prev' ? n - 1 : 1)) % n; Sound.blip(0); } return; }
    if (M === 'help') { if (k === 'back' || k === 'ok' && this.page === 2) { Sound.blip(0); this.go('menu'); } else { this.page = clamp(this.page + (k === 'l' || k === 'u' || k === 'prev' ? -1 : 1), 0, 2); Sound.blip(0); } return; }
    if (!this.rows) return; const n = this.rows.length, R = this.rows[this.sel];
    if (M === 'stage') { const C = 4; if (k === 'l' || k === 'r') this.sel = (this.sel + (k === 'l' ? n - 1 : 1)) % n; else if (k === 'u' || k === 'd') { const s = this.sel + (k === 'u' ? -C : C); if (s >= 0 && s < n) this.sel = s; } }
    else if (M === 'tower' && (k === 'l' || k === 'r')) this.sel = (this.sel + (k === 'l' ? n - 1 : 1)) % n;
    else if (k === 'u' || k === 'd') this.sel = (this.sel + (k === 'u' ? n - 1 : 1)) % n;
    if (k === 'ok') { if (M === 'result' && this.t < 30) return; Sound.blip(1); R[1](); }
    else if (k === 'back') { Sound.blip(0); if (M === 'pause') this.resume(); else if (M === 'menu') this.go('title'); else if (M === 'stage' || M === 'tower') this.go('select'); }
    else { if ((k === 'l' || k === 'r') && R[3]) R[1](k === 'l' ? -1 : 1); Sound.blip(0); }
  },
  selectKey(k, who) {
    const two = this.two, foe = this.opt.mode !== 'tower', n = this.people.length, C = 6; if (!two) who = foe && this.lock[0] ? 1 : 0;
    if (k === 'back') { if (this.lock[who]) this.lock[who] = false; else if (who && !two) this.lock[0] = false; else this.go('menu'); this.after = 0; return Sound.blip(0); }
    if (this.lock[who]) return;
    if (k === 'l' || k === 'r' || k === 'u' || k === 'd') { const i = this.cur[who], R = Math.ceil(n / C); if (k === 'l' || k === 'r') this.cur[who] = (i + (k === 'l' ? n - 1 : 1)) % n; else this.cur[who] = Math.min(n - 1, (Math.floor(i / C) + (k === 'u' ? R - 1 : 1)) % R * C + i % C); Sound.blip(0); }
    if (k === 'ok') { this.lock[who] = true; Sound.combo(); if (this.lock[0] && (this.lock[1] || !foe)) this.after = 26; }
  },

  // ---------- one step, 60 times a second ----------
  tick() {
    this.t++; const w = this.world, M = this.mode;
    if (M === 'select' && this.after > 0 && --this.after === 0) return this.picked();
    if (M === 'vs' && this.t > 130) return this.fight();
    if (M !== 'title' && M !== 'fight' && !(M === 'result' && w)) return;
    const i = [0, 1].map(n => M === 'result' ? NO_INPUT : this.ai[n] ? this.ai[n].think(w.f[n], w.f[1 - n], w) : pads[n].read());
    if (M === 'fight' && this.tr) {
      if (this.dummy === 1) { const m = w.a.move; i[1] = { ...NO_INPUT, b: 1, d: m && m.level === 'low' || w.shots.some(s => s.m.level === 'low') ? 1 : 0 }; }
      const p = i[0], was = this.lastIn || NO_INPUT, f = w.a.face > 0 ? 'r' : 'l', now = ['d', 'u'].filter(k => p[k] && !was[k]); for (const k of ['l', 'r']) if (p[k] && !was[k]) now.push(k === f ? 'f' : 'b_'); for (const k of ['1', '2', '3', '4', 'b', 't', 'a', 'o', 's', 'x']) if (p[k] && !(k === 'b' && was.b)) now.push(k); if (now.length) this.inputs = [{ k: now, t: this.t }, ...this.inputs].slice(0, 9); this.lastIn = p;
      if (this.nextLesson > 0 && --this.nextLesson === 0) { const L = this.lessons(); for (let q = 1; q <= L.length; q++) { const j = (this.lesson + q) % L.length; if (!this.done[L[j].name]) { this.lesson = j; break; } } }
    }
    if (M !== 'result') w.step(i[0], i[1]);
    if (w.phase !== 'ko') this.koAt = null; const ev = w.events; w.events = []; if (M !== 'result') for (const e of ev) { this.handle(e); if (this.world !== w || this.mode === 'result') return; }
    this.views.forEach(v => v.step(w)); this.stepFx(w);
    if (M === 'title' && (w.phase !== 'fight' || this.t % 1500 === 0)) { if (w.phase !== 'ko' || w.t > 150) this.demo(); }
  },
  quiet() { return this.mode === 'title'; },
  float(side, s, col, life = 60, row = 0) { if (!this.quiet()) { this.floats = this.floats.filter(p => p.side !== side || p.row !== row); this.floats.push({ s, side, col, t: 0, life, row }); } },
  add(f, x, y, o = {}) { this.fx.push({ f, x, y, t: 0, a: 1, seed: Math.floor(Math.random() * 900), sp: f.sp || 2, ...o }); },
  light(x, y, r, c, n = 16) { this.lights.push({ x, y, r, c, t: 0, n }); },
  boom(x, y, pal, size = 'heavy', o = {}) { this.add(FX[size](pal), x, y, o); this.light(x, y, size === 'huge' ? 190 : 140, PALGLOW[pal], 18); this.sparks(x, y, size === 'huge' ? 20 : 12, pal, 0, 1.2); },
  handle(e) {
    const f = e.f, q = this.quiet(), S = q ? new Proxy({}, { get: () => () => {} }) : Sound, x = e.x * PX, y = FLOOR - e.y * PX, X = f ? f.x * PX : 0, Y = f ? FLOOR - (f.y + 90) * PX : 0, hue = f ? HUE[f.id] : '';
    switch (e.type) {
      case 'round': if (!q) { const last = this.world.f.every(f => f.wins === 1); if (!this.tr) this.say = { s: last ? 'FINAL ROUND' : 'ROUND ' + e.n, t: 0, life: 82 }; S.gong(); } break;
      case 'fight': if (!this.tr && !q) this.say = { s: 'FIGHT!', t: 0, life: 44, hot: 1 }; S.start(); break;
      case 'swing': { const m = e.m, kick = m.limb === 'N' || m.limb === 'F', heavy = m.btn === '2' || m.btn === '4' || m.finisher; if (m.special) { S.special(); if (!m.amped) { this.float(f.side, cased(m.name), '#ffffff'); if (!f.side && !q) this.learned(m.name); } } else S.swing(kick || heavy); if (heavy || m.special) S.grunt(f.id, m.finisher || m.special); if (f.grounded && (heavy || m.special)) this.dust(f.x - f.face * 20, 1, -f.face); break; }
      case 'super': S.super(); S.grunt(f.id, 2); this.dark = 74; this.superBy = f; if (!q) this.cut = { f, t: 0 }; break;
      case 'amp': S.amp(); this.float(f.side, cased(e.m.name), '#ffd860', 60); this.add(FX.ring('gold'), X, Y, { w: 1.3 }); this.light(X, Y, 150, '#ffd860'); this.sparks(X, Y, 14, 'gold', 0, 1); break;
      case 'breaker': S.breaker(); S.grunt(f.id, 2); this.float(f.side, 'Combo breaker', '#80e8ff', 70); this.shake = 18; this.flash = 6; this.boom(x, y, 'ice', 'huge', { w: 1.1 }); this.add(FX.ring('ice'), x, FLOOR, { sp: 3, w: 2.4 }); break;
      case 'tech': S.perfect(); S.block(); this.float(f.side, 'Throw break', '#80e8ff', 55); this.boom(x, y, 'block'); this.dust(e.x, 4); break;
      case 'dash': S.jump(); this.dust(f.x, 3, -f.face * f.dashDir); break;
      case 'vault': S.swing(1); S.step2(); this.dust(f.x, 5); break;
      case 'smash': S.thud(); S.block(); this.shake = Math.max(this.shake, 10); this.add(FX.heavy('fire'), x, y); this.dust(e.x, 5); this.sparks(x, y, 18, 'dust', 0, 1.3); break;
      case 'jump': S.jump(); this.dust(f.x, 2); break;
      case 'land': S.land(); this.dust(f.x, f.landT > 10 ? 4 : 2); if (f.landT > 24) { S.thud(); this.shake = Math.max(this.shake, 8); } break;
      case 'thud': S.thud(); this.dust(f.x, 6); this.shake = Math.max(this.shake, 9); this.add(FX.ring('dust'), X, FLOOR, { a: 0.7 }); break;
      case 'grab': S.grab(); break;
      case 'restand': S.amp(); this.float(f.side, 'Combo throw', '#a0e8ff', 55); this.add(FX.ring('block'), X, FLOOR - 76, { w: 1.2 }); break;
      case 'trap': S.zap(); this.add(FX.ring(e.kind === 'plate' ? 'ice' : 'mind'), x, FLOOR - (e.kind === 'plate' ? 0 : 150), { w: 0.8 }); break;
      case 'buff': S.amp(); if (e.kind === 'heal') S.perfect(); this.add(FX.ring(e.kind === 'heal' ? 'jade' : hue), X, FLOOR - 6, { w: 1.6, sp: 3 }); this.light(X, Y, 150, PALGLOW[e.kind === 'heal' ? 'jade' : hue], 24); this.sparks(X, Y, 14, e.kind === 'heal' ? 'jade' : hue, 0, 0.9); break;
      case 'armor': S.block(); S.hit(40); this.add(FX.guard('gold'), x, y, { flip: f.face < 0 }); this.sparks(x, y, 8, 'gold', 0, 1); this.shake = Math.max(this.shake, 4); break;
      case 'burn': this.sparks(X, Y, 8, 'hell', 0, 0.8); this.light(X, Y, 90, '#ff4060', 12); break;
      case 'burst': { const pal = { torch: 'fire', cracker: 'gold', orb: 'ice' }[e.kind] || 'fire', yy = e.y ? y : FLOOR - 14; S.quake(); this.shake = Math.max(this.shake, 6); this.boom(x, yy, pal, 'heavy'); if (e.kind === 'cracker') for (let n = 0; n < 5; n++) this.add(FX.hit(n % 2 ? 'fire' : 'gold'), x + (Math.random() - 0.5) * 70, yy - Math.random() * 50, { t: -n * 3, w: 0.7 }); else this.add(FX.pillar(pal), x, FLOOR + 6, { w: 0.6 }); break; }
      case 'shot': { const k = f.move && f.move.shot && f.move.shot.kind; if (/kunai|blade|saw|object|cracker|torch/.test(k)) { S.swing(1); break; } S.shot(); this.add(FX.ring(hue), (f.x + 60 * f.face) * PX, FLOOR - 78); break; }
      case 'strike': this.strike(e, S, x); break;
      case 'warp': S.jump(); S.swing(1); for (const q of [e.x0, e.x1]) { for (let n = 0; n < 7; n++) this.add(FX.puff(f.id === 'kaen' ? 'hell' : 'dark'), (q + (hash(n + q) - 0.5) * 90) * PX, FLOOR - 14 - n * 17, { sp: 2 + n % 2 }); this.light(q * PX, FLOOR - 80, 110, f.c.ui); this.sparks(q * PX, FLOOR - 80, 12, f.id === 'morvane' ? 'dark' : hue, 0, 1); if (f.id === 'kaen') this.add(FX.pillar('hell'), q * PX, FLOOR + 6, { w: 0.8 }); } break;
      case 'parry': S.perfect(); S.grab(); this.float(f.side, 'Counter', '#ffe8a0', 55); this.add(FX.ring('gold'), x, y, { sp: 3, w: 1.5 }); this.add(FX.guard('gold'), (f.x + f.face * 34) * PX, y, { flip: f.face < 0 }); this.light(x, y, 150, '#ffd860'); break;
      case 'punish': this.float(f.side, 'Punish', '#ff9a50', 55, 1); break;
      case 'poor': this.float(f.side, 'Needs 1 power', '#ff9c90', 45); S.blip(0); break;
      case 'break': S.block(); this.boom(x, y, 'ice'); break;
      case 'block': e.perfect ? S.perfect() : S.block(); this.add(FX.guard(e.perfect ? 'gold' : 'block'), (f.x + f.face * 34) * PX, y, { flip: f.face < 0 }); this.light(x, y, e.perfect ? 120 : 70, e.perfect ? '#ffd860' : '#70a0ff', 10); this.sparks(x, y, 6, 'block', f.face * 2, 1); if (e.perfect) { this.float(f.side, 'Flawless block', '#ffe070', 60); this.add(FX.ring('gold'), x, y, { w: 1.2 }); this.sparks(x, y, 14, 'gold', f.face * 2, 1.2); } break;
      case 'hit': {
        const k = Math.min(1.8, e.power / 70), zap = e.kind === 'zap', bm = e.by.move, p = zap ? 'ice' : e.by.has('burn') ? 'hell' : bm && !bm.toss && (bm.shot || bm.special || bm.super) && /nyx|ren|kaen|sora|kaito|morvane/.test(e.by.id) ? HUE[e.by.id] : 'fire'; this.views[f.side].flash = 3;
        this.add(e.big ? FX.huge(p) : k > 0.95 ? FX.heavy(p) : FX.hit(p), x, y); this.spray(x, y, 10 + 22 * k, e.dir * 1.5, 0.9 + k * 0.7); if (k > 0.95) this.add(FX.slash(p), x, y, { w: 1.5, rot: -0.3 * e.dir }); this.light(x, y, 90 + 60 * k, PALGLOW[p], 12);
        this.sparks(x, y, 7 + 9 * k, p, e.dir * 2.2, k); if (zap) S.zap(); S.hit(e.power); if (k > 0.9 || Math.random() < 0.4) S.hurt(f.id);
        if (e.big) { S.quake(); this.shake = 26; this.add(FX.ring(p), x, FLOOR, { sp: 3, w: 2 }); } else this.shake = Math.max(this.shake, e.power > 60 ? 9 : 4);
        if (!q && (f.side === 0 || this.two)) this.rumble(k, this.two ? f.side : 0); break;
      }
      case 'combo': S.combo(); if (!q) { this.names[f.side] = { s: cased(e.name), t: 0 }; if (!f.side) this.learned(e.name); } break;
      case 'ko': this.slow = e.timeUp ? 0 : 60; this.koAt = e.timeUp ? null : { t: 0, f: e.winner ? this.world.f[1 - e.winner.side] : this.world.a }; if (q) break; this.say = { s: e.timeUp ? 'TIME UP' : 'K.O.', t: 0, life: 170, hot: 1, sub: e.perfect ? 'PERFECT!' : e.winner ? e.winner.c.name + ' WINS' : 'DRAW' }; if (!e.timeUp) { S.ko(); this.flash = 12; this.shake = 24; } else S.gong(); break;
      case 'match': if (!q) this.result(e.winner); break;
    }
  },
  strike(e, S, x) { // something hits the floor or comes out of it
    const k = e.kind, big = e.m.amped ? 1.35 : 1; S.quake(); this.shake = Math.max(this.shake, 9); this.dust(e.x, 4);
    if (k === 'mind') { S.zap(); this.add(FX.ring('mind'), x, FLOOR, { sp: 3, w: 1.4 }); for (let n = 0; n < 4; n++) this.add(FX.ring('mind'), x, FLOOR - 24 - n * 34, { sp: 2 + n % 2, w: 0.9 - n * 0.12 }); if (e.m.amped) this.add(FX.huge('mind'), x, FLOOR - 70); this.light(x, FLOOR - 80, 140, '#6478ff', 18); this.sparks(x, FLOOR - 50, 16, 'mind', 0, 1.1); }
    else if (k === 'sword' || k === 'hang') { S.block(); this.shake = Math.max(this.shake, 12); this.boom(x, FLOOR - 20, 'mind'); }
    else if (k === 'stone') { S.thud(); this.shake = 20; this.add(FX.heavy('dust'), x, FLOOR - 16, { w: 1.3 }); this.add(FX.rock(1), x - 20, FLOOR + 5); this.add(FX.rock(0), x + 24, FLOOR + 5); this.dust(e.x, 8); this.light(x, FLOOR - 40, 150, '#ffb050', 18); }
    else if (k === 'plate') { S.zap(); this.boom(x, FLOOR - 40, 'ice', 'huge', { w: 0.8 }); }
    else if (k === 'water') { S.shot(); this.add(FX.pillar('wave'), x, FLOOR + 8, { w: big }); this.add(FX.ring('wave'), x, FLOOR, { sp: 3, w: 1.6 }); this.light(x, FLOOR - 60, 140, '#30d8e8', 18); this.sparks(x, FLOOR - 20, 18, 'wave', 0, 1.3); }
    else if (k === 'snare') { this.add(FX.ring('dark'), x, FLOOR, { sp: 3, w: 1.6 }); this.light(x, FLOOR - 60, 130, '#a060ff', 18); this.sparks(x, FLOOR - 20, 14, 'dark', 0, 1); }
    else if (k === 'fire' || k === 'hell') { const p = k; this.add(FX.pillar(p), x, FLOOR + 8, { w: k === 'hell' ? 1.4 : big }); if (k === 'hell') { this.shake = 14; this.add(FX.ring('hell'), x, FLOOR, { sp: 3, w: 1.5 }); } this.light(x, FLOOR - 70, 160, PALGLOW[p], 20); this.sparks(x, FLOOR - 20, 16, p, 0, 1.3); }
    else if (k === 'rocket') { this.shake = 14; this.boom(x, FLOOR - 40, 'fire', 'huge'); }
    else { S.zap(); this.shake = 12; this.add(FX.heavy('ice'), x, FLOOR - 8); }
  },
  rumble(k, n) { if (!SET.rumble) return; try { const p = [...navigator.getGamepads()].filter(Boolean)[n]; if (p && p.vibrationActuator) p.vibrationActuator.playEffect('dual-rumble', { duration: 90 + 80 * k, strongMagnitude: Math.min(1, 0.4 * k), weakMagnitude: 0.4 }).catch(() => {}); else if (DEV[0] === 'touch' && navigator.vibrate && k > 0.9) navigator.vibrate(30); } catch (e) { /* no motor */ } },
  dust(x, n, dir = 0) { this.spray(x * PX, FLOOR - 1, 8 + n * 8, dir, 0.8 + n * 0.09); for (let i = 0; i < n; i++) this.add(FX.puff(), x * PX + (Math.random() - 0.5) * 34, FLOOR - 5 - Math.random() * 5, { vx: (Math.random() - 0.5) * 2 + dir, vy: -0.2 - Math.random() * 0.3, sp: 3, a: 0.9, w: 0.8 }); },
  // Grains and small lumps. Each one is a formula of its age, so nothing has to be simulated.
  spray(x, y, n, dir, k = 1) { if (!Look.live) return; n *= 0.5; const C = LOOKS[this.stageKey].dust; for (let i = 0; i < n && this.grit.length < 500; i++) { const lump = Math.random() < 0.2, a = Math.random() * 3.14, v = (0.6 + Math.random() * 3.4) * k; this.grit.push({ x: x + (Math.random() - 0.5) * 22, y: y - Math.random() * 3, vx: Math.cos(a) * v + dir * k * (0.6 + Math.random() * 1.8), vy: -Math.sin(a) * v * 0.9 - 0.4, g: lump ? 0.17 : 0.05 + Math.random() * 0.06, d: lump ? 0.985 : 0.93, s: lump ? 2.6 : 1.3, c: C[Math.floor(Math.random() * 3) + (Math.random() < 0.35)], t: 0, n: 20 + Math.random() * (lump ? 26 : 40) }); } },
  sparks(x, y, n, pal, push, k) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 5 * Math.min(1.4, k); this.bits.push({ x, y, px: x, py: y, vx: Math.cos(a) * v + push, vy: Math.sin(a) * v - 1.6, t: 0, n: 14 + Math.random() * 16, c: PAL[pal] }); } },
  stepFx(w) {
    for (const k of ['shake', 'flash', 'dark', 'slow']) if (this[k] > 0) this[k]--; for (const v of this.views) if (v.flash > 0) { v.flash--; if (!v.flash) v.seen = -1; }
    for (const p of this.fx) { p.t++; if (p.vx !== undefined) { p.x += p.vx; p.y += p.vy; p.vx *= 0.93; } } this.fx = this.fx.filter(p => p.t < p.f.n * p.sp);
    for (const p of this.bits) { p.t++; p.px = p.x; p.py = p.y; p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.vx *= 0.96; if (p.y > FLOOR + 6) { p.y = FLOOR + 6; p.vy *= -0.45; } } this.bits = this.bits.filter(p => p.t < p.n);
    for (const p of this.grit) p.t++; this.grit = this.grit.filter(p => p.t < p.n);
    if (w.stop <= 0) for (const f of w.f) if (f.grounded) { if (f.state === 'walk' && f.t % 17 === 9) this.spray(f.x * PX, FLOOR, 7, -Math.sign(f.vx), 0.5); else if ((f.state === 'dash' || f.state === 'attack' && Math.abs(f.vx) > 6) && f.t % 3 === 0) this.spray(f.x * PX, FLOOR, 9, -Math.sign(f.vx), 0.9); }
    for (const p of this.lights) p.t++; this.lights = this.lights.filter(p => p.t < p.n); for (const p of this.floats) p.t++; this.floats = this.floats.filter(p => p.t < p.life);
    if (this.say && ++this.say.t > this.say.life) this.say = null; if (this.cut && ++this.cut.t > 52) this.cut = null; if (this.koAt) this.koAt.t++;
    w.f.forEach((f, i) => { const c = this.cshow[i]; if (f.combo > 1) this.cshow[i] = { n: f.combo, d: f.comboDmg, t: c && c.n === f.combo ? c.t + 1 : 0, out: 0 }; else if (c && ++c.out > 44) this.cshow[i] = null; if (this.names[i] && ++this.names[i].t > 90) this.names[i] = null; });
    if (w.stop > 0) return;
    for (const f of w.f) {
      const m = f.move, v = this.views[f.side], ghost = t0 => { if (v.last) v.ghosts.push({ im: this.tint(v), x: f.x, y: f.y + v.lift, t: t0 }); };
      if ((f.state === 'dash' || f.state === 'vault' || f.state === 'breaker') && f.t % 3 === 0) ghost(f.state === 'dash' ? 4 : 0);
      if (f.has('burn') && f.t % 5 === 0) this.add(FX.puff('hell'), (f.x + (Math.random() - 0.5) * 50) * PX, FLOOR - (f.y + 20 + Math.random() * 120) * PX, { vx: 0, vy: -1, w: 0.4 });
      if (f.state !== 'attack' || f.phase !== 'active') continue;
      if (m.steam) { if (f.t === m.startup && !this.quiet()) Sound.quake(); const r = 30 + (f.t - m.startup) * 7; for (let n = 0; n < 2; n++) { const a = hash(f.t * 3 + n) * 6.283; this.add(FX.puff('steam'), (f.x + Math.cos(a) * r) * PX, FLOOR - (100 + Math.sin(a) * r * 0.9) * PX, { w: 1.7 }); } }
      if (m.wave) { const a = f.t - m.startup, x = f.x + f.face * (50 + a * m.wave); if (a === 0) { if (!this.quiet()) Sound.quake(); this.shake = m.super ? 34 : 14; } if (a % 2 === 0 && x > 0 && x < STAGE_W) { this.add(FX.rock(m.super ? 1 : 0), x * PX, FLOOR + 5); this.light(x * PX, FLOOR - 20, m.super ? 110 : 60, '#ff8030', 12); } if (a % 4 === 0) this.dust(x, 1); }
      if (m.heal && f.t % 4 === 0) this.sparks(f.x * PX, FLOOR - 60, 2, 'jade', 0, 0.6);
      if (m.bell && f.t === m.startup) { if (!this.quiet()) Sound.gong(); this.add(FX.ring('gold'), f.x * PX, FLOOR - 80, { w: 2.2, sp: 3 }); this.shake = 8; }
      if (m.spears && f.t === m.startup) { if (!this.quiet()) { Sound.quake(); Sound.block(); } this.shake = 10; this.dust(f.x, 5); }
      if (m.orbit && f.t % 8 === 0 && !this.quiet()) Sound.swing(1);
      if ((m.dash || m.rise || m.super && m.flurry || f.id === 'nyx' && m.special || m.warp || m.rapid) && f.t % 3 === 0) ghost(0);
      if ((m.dash || m.spin) && f.t % 4 === 0) this.dust(f.x - f.face * 30, 1, -f.face); if (f.rush && f.t % 2) this.sparks((f.x + f.face * 70) * PX, FLOOR - 80, 2, 'gold', f.face, 0.8);
    }
    this.views.forEach(v => { v.ghosts.forEach(q => q.t++); v.ghosts = v.ghosts.filter(q => q.t < 13); });
  },
  tint(v) { const P = this.pool = this.pool || [], n = this.poolN = ((this.poolN || 0) + 1) % 16, c = P[n] || (P[n] = mkCanvas(BW, BH)), q = c.getContext('2d'); q.globalCompositeOperation = 'copy'; q.drawImage(v.last, 0, 0, BW, BH); q.globalCompositeOperation = 'source-in'; q.fillStyle = v.f.c.ui; q.fillRect(0, 0, BW, BH); return c; },
};
