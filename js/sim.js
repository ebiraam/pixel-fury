// The fight itself: movement, attacks, blocking, combos, rounds. No graphics here.
const STAGE_W = 1500, WALL = 60, VIEW_W = 860, METER = 100, AMP_COST = 25, BREAK_COST = 50;
const NO_INPUT = { l: 0, r: 0, u: 0, d: 0, p: 0, k: 0, s: 0, x: 0, b: 0, t: 0, o: 0 }; // t = throw, o = use an object
const PRESS_LIFE = 15; // frames an early button press is remembered
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class Fighter {
  constructor(id, side) { this.id = id; this.c = CHARS[id]; this.side = side; this.wins = 0; this.meter = 0; this.reset(); }
  reset() {
    this.x = STAGE_W / 2 + (this.side ? 150 : -150); this.y = 0; this.vx = 0; this.vy = 0;
    this.face = this.side ? -1 : 1; this.hp = this.c.hp; this.state = 'idle'; this.t = 0;
    this.move = null; this.moveName = ''; this.landed = false; this.hitN = 0; this.lastHit = 0;
    this.chain = ''; this.stun = 0; this.combo = 0; this.comboDmg = 0; this.juggle = 0;
    this.shot = null; this.rush = null; this.grabbing = null; this.queue = []; this.dirs = [];
    this.held = NO_INPUT; this.guardT = 99; this.walkT = 0; this.walkDir = 0; this.lowHit = false; this.landT = 4; this.scale = 1; this.dashQ = null; this.dashDir = 0; this.amped = false; this.superHit = false;
  }
  set(s) { this.state = s; this.t = 0; }
  get grounded() { return this.y <= 0; }
  get free() { return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch' || this.state === 'guard'; }
  get reeling() { return this.state === 'hit' || this.state === 'launch' || this.state === 'held'; }
  get safe() {
    if (this.state === 'attack') return this.grabbing || this.move.super && this.phase === 'startup' || this.rush || this.t < (this.move.inv || 0);
    if (this.state === 'dash') return this.dashDir < 0 && this.t < 8;
    return this.state === 'launch' ? this.juggle >= 5 : ['down', 'getup', 'ko', 'win', 'held', 'breaker', 'vault'].includes(this.state);
  }
  get crouching() { return this.state === 'crouch' || this.state === 'attack' && (this.moveName === 'cpunch' || this.moveName === 'ckick') || (this.state === 'block' || this.state === 'guard') && !!this.held.d; }
  get phase() {
    if (this.state !== 'attack') return '';
    const m = this.move; return this.t < m.startup ? 'startup' : this.t < m.startup + m.active ? 'active' : 'recovery';
  }
  get canBreak() { return (this.state === 'hit' || this.state === 'launch') && !this.superHit && this.hp > 0 && this.meter >= BREAK_COST; }
  hurtbox() {
    const s = this.c.build.s, h = (this.crouching ? 135 : 200) * s, w = 30 * s;
    return [this.x - w, this.x + w, this.y + (this.grounded ? 0 : 20), this.y + h];
  }
  hitbox() {
    const m = this.move;
    if (this.phase !== 'active' || !m.box || m.grab || this.rush) return null;
    if (this.landed && !(m.hits && this.hitN < m.hits && this.t - this.lastHit >= m.every)) return null;
    let [n, f, b, t] = m.box;
    if (m.wave) { f += (this.t - m.startup) * m.wave; n = Math.max(0, f - 130); }
    const a = this.x + n * this.face, z = this.x + f * this.face;
    return [Math.min(a, z), Math.max(a, z), this.y + b, this.y + t];
  }

  // ---------- reading buttons ----------
  read(i, frozen) {
    this.guardT = i.b ? (this.held.b ? this.guardT + 1 : 0) : 99;
    this.held = i;
    const fx = (i.r - i.l) * this.face, n = 5 + fx + (i.u ? 3 : 0) - (i.d ? 3 : 0); // number pad directions
    for (const d of this.dirs) d.a++;
    if (!this.dirs.length || this.dirs[this.dirs.length - 1].n !== n) {
      const [p, q] = this.dirs.slice(-2); if ((n === 6 || n === 4) && q && q.n === 5 && p.n === n && p.a < 16) this.dashQ = { d: n === 6 ? 1 : -1, a: 0 }; // the same direction twice
      this.dirs.push({ n, a: 0 });
    }
    if (this.dashQ && ++this.dashQ.a > 6) this.dashQ = null;
    if (this.dirs.length > 6) this.dirs.shift();
    if (!frozen) for (const q of this.queue) q.age++;
    this.queue = this.queue.filter(q => q.age < PRESS_LIFE);
    for (const k of ['x', 's', 't', 'o', 'k', 'p']) if (i[k]) {
      let b = k, dir = i.d ? 'd' : fx > 0 ? 'f' : fx < 0 && k !== 's' ? 'b' : '';
      if (k === 'p' || k === 'k') { const m = this.motion(); if (m !== null) { b = 's'; dir = m; } }
      this.queue.push({ b, dir, guard: !!i.b, age: 0 });
      if (this.queue.length > 3) this.queue.shift();
      break;
    }
  }
  motion() { // arcade style inputs: quarter circles and the dragon punch motion
    const s = this.dirs.filter(d => d.a < 24).map(d => d.n).join('');
    return /623$|6236$/.test(s) ? 'd' : /236$/.test(s) ? '' : /214$/.test(s) ? 'f' : null;
  }

  // What a press would do right now: { name, move, chain } or null.
  resolve(q) {
    if (q.b === 'x') return this.meter >= METER ? { name: 'x' } : null;
    if (q.b === 's') { const name = 's' + q.dir; return this.c.moves[name].shot && this.shot ? null : { name }; }
    if (q.b === 'o') return null; // objects are handled in step()
    if (q.b === 't' || q.b === 'p' && q.guard && !this.chain) return this.chain ? null : { name: q.dir === 'b' ? 'throwB' : 'throw' };
    if (q.dir === 'b' && !this.chain) return { name: q.b === 'p' ? 'launcher' : 'overhead' };
    const tok = q.dir === 'd' ? q.b.toUpperCase() : q.b, ch = this.chain + tok, L = this.c.combos;
    const done = L.find(c => c.seq === ch); if (done) return { name: 'finish', move: done.move, chain: ch };
    if (this.chain && !L.some(c => c.seq.startsWith(ch))) return null;
    const prev = this.chain.slice(-1), second = (this.chain.match(new RegExp(tok, 'g')) || []).length % 2 === 1;
    return { name: { p: second ? 'punch2' : 'punch', k: second || prev === 'k' ? 'kick2' : 'kick', P: 'cpunch', K: 'ckick' }[tok], chain: ch };
  }
  take(ok = () => true) { // first remembered press that can be used
    for (let i = 0; i < this.queue.length; i++) { const r = this.resolve(this.queue[i]); if (r && ok(r)) { this.queue.splice(0, i + 1); return r; } }
    return null;
  }
  start(r, w) {
    this.move = r.move || this.c.moves[r.name]; this.moveName = r.name; this.landed = false; this.hitN = 0; this.lastHit = 0;
    this.chain = r.chain || ''; this.rush = null; this.grabbing = null; this.amped = false; this.set('attack');
    if (!this.move.air) this.vx = 0;
    if (this.move.super) { this.meter = 0; this.scale = Math.max(0.55, 1 - 0.09 * this.combo); w.stop = 46; w.emit('super', { f: this }); }
    else w.emit('swing', { f: this, m: this.move, name: r.name });
  }

  get isThrow() { const q = this.queue.find(q => (q.b === 't' || q.b === 'p' && q.guard) && q.age <= 6); return !!q; }
  amplify(w) { // Special pressed again: pay one part of the bar and add an attack
    const m = this.move, i = this.queue.findIndex(q => q.b === 's'); if (i < 0 || !m.amp || this.amped || this.meter < AMP_COST) return false;
    this.queue.splice(0, i + 1); this.meter -= AMP_COST; w.emit('amp', { f: this, m: m.amp });
    if (m.amp.bounce) { this.amped = true; return true; }
    this.start({ name: 'amp', move: m.amp }, w); return true;
  }
  breaker(w, foe) { // escape a combo in a burst of energy
    this.meter -= BREAK_COST; this.queue = []; this.set('breaker'); this.vx = 0; this.vy = this.y > 0 ? 5 : 0; this.juggle = 0; this.stun = 0;
    const dir = foe.x >= this.x ? 1 : -1; foe.move = null; foe.moveName = ''; foe.chain = ''; foe.queue = []; foe.rush = null; foe.vx = dir * 13; foe.combo = 0;
    if (foe.y > 0) { foe.set('launch'); foe.vy = 7; foe.juggle = 5; } else { foe.set('hit'); foe.stun = 26; foe.superHit = true; }
    for (const s of w.shots) if (s.owner === foe) s.dead = 1; w.strikes = w.strikes.filter(s => s.owner !== foe); w.stop = 16; w.emit('breaker', { f: this, x: this.x, y: this.y + 100 });
  }
  useObject(w, onlyVault) {
    const i = this.queue.findIndex(q => q.b === 'o'); if (i < 0) return false; this.queue.splice(i, 1);
    const p = w.near(this); if (!p || onlyVault && p.type !== 'vault') return false; p.wait = p.type === 'vault' ? 360 : w.opt.training ? 240 : 1e9;
    if (p.type === 'vault') { this.set('vault'); this.y = 0.1; this.vy = 21; this.vx = (p.x < STAGE_W / 2 ? 1 : -1) * 12; w.emit('vault', { f: this, p }); }
    else this.start({ name: 'toss' }, w);
    return true;
  }

  // ---------- one frame ----------
  step(w, foe) {
    const i = this.held, c = this.c; this.t++;
    if (this.free) {
      this.face = foe.x >= this.x ? 1 : -1; this.chain = '';
      const dq = this.dashQ; this.dashQ = null;
      if (this.useObject(w)) return this.move_(w);
      const r = this.take();
      if (r) this.start(r, w);
      else if (dq && !i.b) { this.set('dash'); this.dashDir = dq.d; w.emit('dash', { f: this }); }
      else if (i.b) { if (this.state !== 'guard') this.set('guard'); this.vx = 0; }
      else if (i.u) { this.set('jump'); this.vy = c.jumpV; this.y = 0.1; this.vx = (i.r - i.l) * c.jumpX; w.emit('jump', { f: this }); }
      else if (i.d) { if (this.state !== 'crouch') this.set('crouch'); this.vx = 0; }
      else {
        const dir = i.r - i.l;
        if (dir) { if (this.state !== 'walk') this.set('walk'); this.walkDir = dir * this.face; this.vx = dir * (this.walkDir > 0 ? c.walk : c.back); this.walkT += this.walkDir * c.walk / 30; }
        else { if (this.state !== 'idle') this.set('idle'); this.vx = 0; }
      }
    } else if (this.state === 'dash') { // forward dashes can turn into an attack, back dashes start untouchable
      const fw = this.dashDir > 0, n = fw ? 15 : 19; this.vx = this.dashDir * this.face * (fw ? c.walk * 2.7 : c.back * 3) * (this.t < n * 0.6 ? 1 : 0.45);
      const r = fw && this.t > 4 ? this.take() : null;
      if (r) this.start(r, w); else if (this.t > n || fw && this.t > 7 && (i.b || i.u)) { this.vx = 0; this.set('idle'); }
    } else if (this.state === 'vault') { if (this.t > 20) this.set('jump'); }
    else if (this.state === 'breaker') { this.vx = 0; if (this.t > 20 && this.grounded) this.set('idle'); }
    else if ((this.state === 'hit' || this.state === 'launch') && this.canBreak && foe.combo > 0 && this.queue.some(q => q.b === 'x')) this.breaker(w, foe);
    else if (this.state === 'block' && this.useObject(w, true)) { /* leaping out of the corner */ }
    else if (this.state === 'jump') {
      const q = this.queue.find(q => q.b === 'k' || q.b === 'p');
      if (q) { this.queue = []; this.start({ name: q.b === 'k' ? 'akick' : 'apunch' }, w); }
    } else if (this.state === 'attack') this.stepAttack(w, foe);
    else if (this.state === 'hit' || this.state === 'block') { this.vx *= 0.86; if (--this.stun <= 0) this.set('idle'); }
    else if (this.state === 'land') { this.vx = 0; if (this.t > this.landT) this.set('idle'); }
    else if (this.state === 'down') { this.vx *= 0.85; if (this.t > 30) this.set('getup'); }
    else if (this.state === 'getup') { this.vx = 0; if (this.t > 18) { this.juggle = 0; this.set('idle'); } }
    else if (this.state === 'ko' && this.grounded) this.vx *= 0.9;
    this.move_(w);
  }
  move_(w) {
    const c = this.c; if (this.state === 'held') return; // the grabber moves this fighter
    this.x += this.vx;
    if (this.y > 0) {
      this.y += this.vy; this.vy -= c.gravity;
      if (this.y <= 0) {
        this.y = 0; this.vy = 0;
        if (this.state === 'vault') this.set('land'); else if (this.state === 'launch') { this.set('down'); w.emit('thud', { f: this }); }
        else if (this.state === 'ko') { this.t = 0; w.emit('thud', { f: this }); }
        else if (this.state === 'jump' || this.state === 'attack') { this.landT = this.move && this.move.landRec || 4; this.move = null; this.moveName = ''; this.chain = ''; this.set('land'); w.emit('land', { f: this }); }
      }
    }
    this.x = clamp(this.x, WALL, STAGE_W - WALL);
  }
  charge(n) { this.meter = Math.min(METER, this.meter + n); }

  stepAttack(w, foe) {
    const m = this.move, end = m.startup + m.active + m.recovery, live = w.phase === 'fight';
    if (this.grabbing) { // carry the other fighter, then throw
      const g = this.grabbing, len = m.slam ? 44 : 28, q = ++g.t / len; if (live) this.amplify(w);
      if (!m.slam && g.t <= 15 && live && foe.isThrow) { // the other fighter pressed throw in time: both break free
        this.grabbing = null; this.move = null; this.moveName = ''; foe.y = 0; foe.vy = 0; foe.queue = []; this.queue = []; const s = this.face;
        for (const [f, k] of [[this, -1], [foe, 1]]) { f.set('block'); f.stun = 16; f.vx = s * k * 10; } w.stop = 8; w.emit('tech', { f: foe, x: (this.x + foe.x) / 2, y: 120 }); return;
      } this.vx = 0; this.t = m.startup + 1;
      const turn = m.back ? 136 * Math.max(0, q - 0.35) / 0.65 : 60 * Math.min(1, (q - 0.35) * 3); foe.x = clamp(this.x + this.face * (q < 0.35 ? 62 : 62 - turn), WALL, STAGE_W - WALL);
      foe.y = q < 0.35 ? 10 : m.slam ? 10 + 230 * Math.sin(Math.min(1, (q - 0.35) / 0.65) * Math.PI * 0.86) : 10 + 130 * Math.min(1, (q - 0.35) * 3);
      if (g.t >= len) {
        this.grabbing = null; this.t = m.startup + m.active; foe.x = clamp(this.x + this.face * (m.back ? -74 : 74), WALL, STAGE_W - WALL);
        if (live) w.hit(this, foe, { ...m, dmg: m.dmg + (this.amped ? m.amp.dmg : 0), grab: 0, knock: 1, vy: this.amped ? m.amp.vy : m.slam ? 9 : 8, push: this.amped ? 2 : 9, stop: m.slam ? 18 : 10, sure: 1, quake: m.slam }, { x: foe.x, y: 40 }, this.x);
        else { foe.set('launch'); foe.vy = 5; }
      }
      return;
    }
    if (this.rush) { // locked flurry
      const r = this.rush, F = m.flurry; this.vx = 0; this.t = m.startup + 1;
      if (!live || foe.state !== 'hit') { this.rush = null; this.t = m.startup + m.active; }
      else if (++r.t % F.every === 0) {
        const last = ++r.n > F.hits, at = { x: foe.x - this.face * 14, y: 75 + r.n * 37 % 90 };
        w.hit(this, foe, last ? { super: 1, dmg: F.finish, knock: 1, vy: 16, push: 12, stop: 18, sure: 1 } : { super: 1, hold: 1, dmg: F.dmg, stun: 24, push: 0, stop: 1, sure: 1 }, at, this.x);
        if (last) { this.rush = null; this.t = m.startup + m.active; }
      }
      return;
    }
    const act = this.phase === 'active';
    if (m.rise) { if (this.t === m.startup) { this.y = Math.max(this.y, 0.1); this.vy = m.rise; this.vx = 3.4 * this.face; } else if (this.t < m.startup) this.vx = 0; }
    else if (!m.air) {
      if (m.spin) this.vx = act ? m.spin * this.face : 0;
      else if (m.dash) this.vx = act && !this.landed ? m.dash * this.face : this.vx * 0.8;
      else this.vx = this.t >= m.startup - 3 && this.t < m.startup + 1 ? m.lunge * this.face : this.vx * 0.7;
    }
    if (m.shot && this.t === m.startup) {
      const s = { owner: this, x: this.x + 66 * this.face, y: m.shot.y, dir: this.face, m, kind: m.shot.kind, r: m.shot.r, left: m.shot.hits, wait: 0, t: 0 };
      this.shot = s; w.shots.push(s); w.emit('shot', { f: this });
    }
    if (m.storm && act && (this.t - m.startup) % 12 === 0) { const n = (this.t - m.startup) / 12; if (n < m.storm) w.strikes.push({ owner: this, m, x: foe.x + foe.vx * 8, t: 0, last: n === m.storm - 1 }); }
    if (m.grab && act && !this.landed && live) {
      const d = (foe.x - this.x) * this.face;
      if (d > 0 && d < m.grab && foe.grounded && (foe.free || foe.state === 'dash' && !foe.safe || foe.state === 'attack' && !foe.safe)) {
        this.landed = true; this.grabbing = { t: 0 }; foe.move = null; foe.moveName = ''; foe.rush = null; foe.set('held'); foe.face = -this.face; foe.vx = 0; w.emit('grab', { f: this });
      }
    }
    if (m.amp && !m.grab && (this.landed || m.shot && this.t > m.startup) && this.t >= m.startup + 1 && this.amplify(w)) return;
    if (m.amped && m.rise && this.landed && foe.state === 'launch' && this.t > m.startup + 3) { const q = this.queue.find(q => q.b === 'p' || q.b === 'k'); if (q) { this.queue = []; this.vx = this.face * 3; this.start({ name: q.b === 'k' ? 'akick' : 'apunch' }, w); return; } } // an amplified rise can go on in the air
    if (m.launch && this.landed && foe.state === 'launch' && this.grounded) { // after a launcher: jump after them, or recover early
      if (this.held.u && this.t >= m.startup + 2) { this.move = null; this.moveName = ''; this.chain = ''; this.set('jump'); this.vy = this.c.jumpV * 0.92; this.y = 0.1; this.vx = this.face * 2.4; w.emit('jump', { f: this }); return; }
      if (this.t >= m.startup + m.active + 5 && !this.queue.some(q => q.b === 's' || q.b === 'x')) this.t = end;
    }
    // Once a hit connects, the next button of a combo, a special or a super may interrupt this move.
    if (this.landed && this.t >= m.startup + 1 && !m.super && !m.grab && !m.special) {
      if (m.air) { if (this.moveName === 'apunch' && this.queue.some(q => q.b === 'k')) { this.queue = []; this.start({ name: 'akick' }, w); return; } }
      else { const r = this.take(r => m.finisher ? r.name[0] === 's' || r.name === 'x' : true); if (r) { this.start(r, w); return; } }
    } else if (this.landed && m.special && this.grounded && this.t >= m.startup + 1) { const r = this.take(r => r.name === 'x'); if (r) { this.start(r, w); return; } }
    if (this.t >= end && !(m.rise && !this.grounded)) { this.move = null; this.moveName = ''; this.chain = ''; this.set(m.air ? 'jump' : 'idle'); }
  }

  canBlock(level) {
    if (!this.grounded || !this.held.b || !(this.free || this.state === 'block')) return false;
    return level === 'low' ? !!this.held.d : level === 'overhead' ? !this.held.d : true;
  }
}

class World {
  constructor(a, b, opt = {}) {
    this.a = new Fighter(a, 0); this.b = new Fighter(b, 1); this.opt = opt; // opt.training: health refills, no clock
    this.a.alt = 0; this.b.alt = a === b ? 1 : 0; // the second of two equal fighters wears other colours
    this.f = [this.a, this.b]; this.round = 1; this.events = []; this.beginRound();
  }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  beginRound() {
    this.a.reset(); this.b.reset(); this.shots = []; this.strikes = [];
    this.props = [{ type: 'vault', x: 118 }, { type: 'toss', x: 440 }, { type: 'toss', x: 1060 }, { type: 'vault', x: 1382 }].map(p => ({ ...p, wait: 0 })); // things in the stage to use
    this.phase = 'intro'; this.t = 0; this.clock = 3600; this.stop = 0; this.winner = null; this.emit('round', { n: this.round });
  }
  near(f) { return this.props.find(p => p.wait <= 0 && Math.abs(p.x - f.x) < 85); }
  step(ia, ib) {
    this.t++;
    const live = this.phase === 'fight', frozen = this.stop > 0, { a, b } = this;
    a.read(live ? ia : NO_INPUT, frozen); b.read(live ? ib : NO_INPUT, frozen);
    if (frozen) { this.stop--; return; }
    if (this.phase === 'intro' && this.t >= (this.opt.training ? 20 : 100)) { this.phase = 'fight'; this.emit('fight'); }
    for (const p of this.props) if (p.wait > 0) p.wait--;
    a.step(this, b); b.step(this, a); this.separate();
    if (live) {
      const ha = this.touches(a, b), hb = this.touches(b, a), ma = a.move, mb = b.move; // find both before applying, so hits can trade
      if (ha) this.hit(a, b, ma, ha, a.x);
      if (hb) this.hit(b, a, mb, hb, b.x);
      this.stepShots(); this.stepStrikes();
      if (this.opt.training) this.refill();
      else if (a.hp <= 0 || b.hp <= 0) this.endRound(false);
      else if (--this.clock <= 0) this.endRound(true);
    }
    for (const f of this.f) { const foe = f === a ? b : a; if (!foe.reeling) { f.combo = 0; f.comboDmg = 0; } }
    if (this.phase === 'ko') { if (this.winner && this.t > 70 && this.winner.free) this.winner.set('win'); if (this.t > 200) this.nextRound(); }
  }
  refill() { for (const f of this.f) { if (f.free && f.hp < f.c.hp) f.hp = Math.min(f.c.hp, f.hp + 25); f.meter = Math.min(METER, f.meter + 0.6); } }
  touches(at, df) {
    const h = at.hitbox(); if (!h || df.safe || at.move.level === 'high' && df.grounded && df.crouching) return null; // highs pass over a crouching fighter
    const u = df.hurtbox(); if (h[0] > u[1] || h[1] < u[0] || h[2] > u[3] || h[3] < u[2]) return null;
    return { x: at.face > 0 ? clamp(h[1], u[0], df.x) : clamp(h[0], df.x, u[1]), y: (Math.max(h[2], u[2]) + Math.min(h[3], u[3])) / 2 };
  }

  hit(at, df, m, p, from) {
    const dir = df.x >= from ? 1 : -1;
    if (!m.shot && !m.storm) { at.landed = true; at.hitN++; at.lastHit = at.t; }
    const more = m.hits && at.hitN < m.hits; // not the last hit of a multi-hit move
    if (!m.sure && df.canBlock(m.level)) {
      const perfect = df.guardT <= 7;
      df.set('block'); df.stun = perfect ? 5 : m.block; df.vx = dir * m.push * (perfect ? 0.4 : 0.8);
      if ((m.special || m.super) && !perfect) df.hp = Math.max(1, df.hp - Math.round(m.dmg * 0.12));
      df.charge(perfect ? 14 : 3); if (!m.super) at.charge(1.5);
      if (perfect && !m.shot && !m.storm && at.state === 'attack' && at.grounded) at.vx = -dir * 6;
      this.stop = Math.max(this.stop, Math.ceil(m.stop * 0.6) + (perfect ? 5 : 0));
      this.emit('block', { f: df, x: p.x, y: p.y, perfect });
    } else {
      df.superHit = !!m.super; if (m.amped) df.juggle = Math.min(df.juggle, 1);
      at.combo = df.reeling ? at.combo + 1 : 1; if (at.combo === 1) at.comboDmg = 0;
      let dmg = Math.round(m.dmg * (m.super ? at.scale : Math.max(0.35, 1 - 0.13 * (at.combo - 1))));
      if (m.hold) dmg = Math.min(dmg, df.hp - 1);
      if (this.opt.training) dmg = Math.min(dmg, df.hp - 1);
      if (!m.super) at.charge(dmg * 0.11 + (m.finisher ? 8 : 0)); df.charge(dmg * 0.06);
      at.comboDmg += dmg; df.hp = Math.max(0, df.hp - dmg);
      if (df.grabbing) { df.grabbing = null; at.set('launch'); at.vy = 5; } // hit while holding someone: they fall free
      df.face = -dir; df.move = null; df.moveName = ''; df.rush = null; df.chain = ''; df.queue = [];
      df.lowHit = p.y - df.y < 100;
      const dead = df.hp <= 0, air = !df.grounded;
      if (dead || m.knock && !more || air && !m.hold) {
        if (df.state === 'launch') df.juggle++; else df.juggle = air ? 1 : 0;
        df.set(dead ? 'ko' : 'launch'); df.y = Math.max(df.y, 0.1);
        df.vy = dead ? 12 : more ? 6 : Math.max(6, (m.vy || 8) - df.juggle * 1.5); df.vx = dir * (dead ? 7 : more ? 3 : m.push * 0.7);
      } else { df.set('hit'); df.stun = m.stun || 20; df.vx = dir * m.push; }
      if (m.flurry && !dead) at.rush = { n: 0, t: 0 };
      this.stop = Math.max(this.stop, more ? 4 : m.stop);
      this.emit('hit', { f: df, by: at, x: p.x, y: p.y, power: dmg, dir, big: m.super && !m.hold || m.quake, kind: m.field || m.storm || at.id === 'volt' && !m.toss && (m.special || m.shot) ? 'zap' : '' });
      if (m.finisher) this.emit('combo', { f: at, name: m.finisher, hits: at.combo });
    }
    if (at.grounded && !m.dash && !m.shot && !m.storm && !m.sure && (df.x <= WALL + 4 || df.x >= STAGE_W - WALL - 4)) at.x -= dir * m.push * 2; // against the edge the attacker slides back
  }

  stepShots() {
    for (const s of this.shots) {
      const foe = s.owner === this.a ? this.b : this.a, big = s.kind === 'tsunami'; s.t++; if (s.wait > 0) s.wait--;
      s.x += s.dir * s.m.shot.speed * (s.touch ? 0.35 : 1);
      if (s.x < -80 || s.x > STAGE_W + 80) { s.dead = 1; continue; }
      const h = foe.hitbox();
      if (h && foe.move.breaks && !big && Math.abs(s.x - foe.x) < 130) { s.dead = 1; this.emit(s.kind === 'object' ? 'smash' : 'break', { x: s.x, y: s.y }); continue; }
      const u = foe.hurtbox();
      if (!s.wait && !foe.safe && s.x + s.r > u[0] && s.x - s.r < u[1] && s.y + s.r * 0.7 > u[2] && s.y - s.r * 0.7 < u[3]) {
        s.left--; s.wait = 7; s.touch = 1; const last = s.left <= 0;
        this.hit(s.owner, foe, big ? { ...s.m, knock: last ? 1 : 0, vy: last ? 15 : 7, push: last ? 11 : 2.6, stop: last ? 16 : 4 } : s.m, { x: foe.x - s.dir * 20, y: clamp(s.y, foe.y + 15, foe.y + 150) }, s.x - s.dir * 80);
        if (last) s.dead = 1; if (s.kind === 'object') this.emit('smash', { x: s.x, y: s.y });
      }
    }
    const [p, q] = this.shots; // two shots cancel out, except against a super
    if (p && q && p.owner !== q.owner && !p.dead && !q.dead && Math.abs(p.x - q.x) < p.r + q.r && Math.abs(p.y - q.y) < 60) {
      const bp = p.kind === 'tsunami', bq = q.kind === 'tsunami'; if (!bp || bq) p.dead = 1; if (!bq || bp) q.dead = 1; this.emit('break', { x: (p.x + q.x) / 2, y: p.y });
    }
    for (const s of this.shots) if (s.dead && s.owner.shot === s) s.owner.shot = null;
    this.shots = this.shots.filter(s => !s.dead);
  }
  stepStrikes() {
    for (const s of this.strikes) {
      s.t++; const foe = s.owner === this.a ? this.b : this.a;
      if (s.t === 16) { this.emit('strike', { x: s.x }); if (!foe.safe && Math.abs(foe.x - s.x) < 66) this.hit(s.owner, foe, { ...s.m, knock: s.last, stop: s.last ? 16 : 6 }, { x: foe.x, y: foe.y + 110 }, foe.x - s.owner.face * 10); }
    }
    this.strikes = this.strikes.filter(s => s.t < 28);
  }

  separate() {
    const { a, b } = this, off = f => f.state === 'down' || f.state === 'ko' || f.state === 'held' || f.state === 'launch' || f.state === 'vault';
    if (!off(a) && !off(b) && Math.abs(a.y - b.y) <= 130) {
      const need = 43 * (a.c.build.s + b.c.build.s), d = b.x - a.x, over = need - Math.abs(d);
      if (over > 0) {
        const s = d === 0 ? a.face : Math.sign(d); a.x -= s * over / 2; b.x += s * over / 2;
        for (const [f, g] of [[a, b], [b, a]]) { const cl = clamp(f.x, WALL, STAGE_W - WALL); if (cl !== f.x) { g.x += cl - f.x; f.x = cl; } }
      }
    }
    const over = Math.abs(a.x - b.x) - (VIEW_W - 110); // keep both on one screen
    if (over > 0) { const s = Math.sign(b.x - a.x); a.x += s * over / 2; b.x -= s * over / 2; }
  }
  endRound(timeUp) {
    this.phase = 'ko'; this.t = 0; this.shots = []; this.strikes = []; this.a.shot = this.b.shot = null;
    const ra = this.a.hp / this.a.c.hp, rb = this.b.hp / this.b.c.hp;
    this.winner = Math.abs(ra - rb) < 1e-9 ? null : ra > rb ? this.a : this.b; if (this.winner) this.winner.wins++;
    this.emit('ko', { timeUp, winner: this.winner, perfect: this.winner && this.winner.hp === this.winner.c.hp });
  }
  nextRound() {
    const champ = this.f.find(f => f.wins >= 2);
    if (champ) { this.phase = 'match'; this.t = 0; this.emit('match', { winner: champ }); return; }
    this.round++; this.beginRound();
  }
}

// ---------- computer opponent: presses the same buttons a player does ----------
const LEVELS = {
  easy: { think: 28, block: 0.2, smart: 0.3, attack: 0.36, combo: 0.2, react: 13 },
  normal: { think: 16, block: 0.5, smart: 0.6, attack: 0.6, combo: 0.55, react: 8 },
  hard: { think: 9, block: 0.8, smart: 0.88, attack: 0.8, combo: 0.92, react: 4 },
};
class AI {
  constructor(level) { this.L = LEVELS[level]; this.wait = 0; this.plan = {}; this.seen = null; this.guard = false; this.route = null; this.at = null; this.script = []; this.once = {}; }
  first(key, tag, p) { if (this.once[key] === tag) return false; this.once[key] = tag; return this.chance(p); } // roll the dice only once for each situation
  chance(p) { return Math.random() < p; }
  press(out, tok) { out[tok.toLowerCase()] = 1; if (tok === tok.toUpperCase()) out.d = 1; }
  useObject(me, foe, w, dist) {
    const p = w.near(me); if (!p) return false; const L = this.L;
    return p.type === 'toss' ? dist > 190 && !foe.safe && this.chance(L.smart * 0.5) : dist < 170 && this.chance(L.smart * 0.35);
  }
  think(me, foe, w) {
    const L = this.L, out = { ...NO_INPUT }, dir = foe.x >= me.x ? 1 : -1, dist = Math.abs(foe.x - me.x), fwd = dir > 0 ? 'r' : 'l', back = dir > 0 ? 'l' : 'r';
    const shot = foe.shot, storm = w.strikes.find(s => s.owner === foe), threat = storm || (foe.state === 'attack' && !foe.move.shot && foe.phase !== 'recovery' ? foe.move : shot);
    if (threat && threat !== this.seen) { this.seen = threat; this.guard = this.chance(L.block); this.lowRight = this.chance(L.smart); this.hop = this.chance(0.35); this.reactAt = w.t + L.react; }
    if (!threat) this.seen = null;
    // being thrown: break free if quick enough. In a combo: spend power to escape.
    if (me.state === 'held') { if (foe.grabbing && foe.grabbing.t === 1) this.tech = this.chance(L.smart * 0.5) ? L.react + 2 : 0; if (this.tech && foe.grabbing && foe.grabbing.t === this.tech) out.t = 1; return out; }
    if (me.reeling) { if (me.canBreak && foe.combo >= 3 && this.first('break', w.round + '/' + Math.floor((w.t - me.t) / 40), L.smart * (me.hp < me.c.hp * 0.45 ? 0.3 : 0.1))) out.x = 1; return out; }
    if (this.script.length) { const q = this.script.shift(); if (me.free || me.state === 'dash') return { ...out, ...q }; this.script = []; }
    if (threat && this.guard && w.t >= this.reactAt && (me.free || me.state === 'block')) {
      const lv = (threat.m || threat).level, gap = shot === threat ? (me.x - shot.x) * shot.dir : 0;
      if (shot === threat ? gap > 0 && gap < 210 : storm || dist < 220 || threat.dash && dist < 420 || threat.wave) {
        if (threat.grab && this.lowRight) { out.u = 1; out[back] = 1; return out; }
        if (shot === threat && shot.kind !== 'tsunami' && this.hop && gap > 110) { out.u = 1; out[fwd] = 1; return out; }
        out.b = 1; if (lv === 'low') out.d = +this.lowRight; else if (lv === 'overhead') out.d = +!this.lowRight; return out;
      }
    }
    if (me.state === 'attack') { // continue a combo after a hit
      const M = me.move; if (M.amp && me.meter >= AMP_COST && me.meter < METER && (me.grabbing && me.grabbing.t > 4 || foe.reeling && !foe.safe && (me.landed || M.shot && me.t > M.startup)) && this.first('amp', M.name + (w.t - me.t), L.combo * 0.6)) { out.s = 1; return out; }
      if (M.amped && M.rise && me.landed && foe.state === 'launch' && this.first('rise', w.t - me.t, L.combo)) { out.p = 1; return out; }
      if (M.launch && !M.amped && me.landed && foe.state === 'launch' && !M.finisher && this.first('air', w.t - me.t, L.combo * 0.4)) { out.u = 1; return out; }
      if (!me.landed || !foe.reeling || me.move === this.at) return out;
      if (me.t < me.move.startup + 1) return out;
      this.at = me.move;
      if (!me.chain) { if (me.move.special && me.meter >= METER && this.chance(L.smart * 0.5)) out.x = 1; return out; }
      if (me.chain.length === 1) this.route = this.chance(L.combo) ? me.c.combos.filter(c => c.seq.startsWith(me.chain))[Math.floor(Math.random() * 9) % Math.max(1, me.c.combos.filter(c => c.seq.startsWith(me.chain)).length)] : null;
      if (me.meter >= METER && me.chain.length > 1 && this.chance(L.smart * 0.6)) { out.x = 1; return out; }
      if (me.move.finisher) { if (this.chance(L.combo * 0.6)) { out.s = 1; if (me.id === 'volt') out[fwd] = 1; else if (me.id !== 'bruno') { if (me.move.vy > 14) out.d = 1; else if (this.chance(0.5)) out[fwd] = 1; } } } // Bruno and Volt pick the special that can reach a launched opponent
      else if (this.route && this.route.seq.startsWith(me.chain)) this.press(out, this.route.seq[me.chain.length]);
      else if (this.chance(L.combo * 0.3)) out.s = 1;
      return out;
    }
    this.at = null;
    if (me.state === 'jump' && foe.state === 'launch' && dist < 130 && Math.abs(foe.y - me.y) < 90) { out[me.vy > 0 ? 'p' : 'k'] = 1; return out; }
    if (me.state === 'jump') { if (dist < 150 && me.vy < 2 && this.chance(0.3)) out[this.chance(0.7) ? 'k' : 'p'] = 1; return out; }
    if (!me.free) return out;
    if (--this.wait <= 0) {
      this.wait = L.think * (0.6 + Math.random() * 0.8); const p = this.plan = {}, r = Math.random();
      if (me.meter >= METER && !foe.safe && foe.y <= 0 && dist < 320 && this.chance(L.smart * (foe.state === 'attack' ? 0.5 : 0.1))) p.tap = 'x';
      else if (this.useObject(me, foe, w, dist)) p.obj = 1;
      else if (foe.state === 'launch' && !foe.safe && foe.y < 200 && dist < 165 && this.chance(L.combo * 0.8)) p.tok = foe.y > 110 ? 'k' : 'p';
      else if (foe.y > 30 && dist < 170 && this.chance(L.smart)) { p.tap = 's'; p.d = me.id !== 'volt' && me.id !== 'bruno'; if (me.id === 'bruno') { p.tap = ''; p.tok = 'p'; } }
      else if (foe.safe || foe.state === 'launch') p.hold = dist < 170 ? back : dist > 260 ? fwd : '';
      else if (dist < 135) {
        if ((foe.state === 'guard' || foe.state === 'block') && this.chance(L.smart * 0.6)) { if (me.id === 'bruno') { p.tap = 's'; p.f = 1; } else { p.grab = 1; p.hold = this.chance(me.x < 260 || me.x > STAGE_W - 260 ? 0.7 : 0.25) ? back : ''; } }
        else if (foe.state === 'guard' && this.chance(L.smart)) { if (foe.held.d) p.heavy = 'k'; else p.tok = 'K'; } // open up the guard: overhead or low
        else if (this.chance(0.1 * L.attack)) p.grab = 1;
        else if (this.chance(0.12 * L.attack)) p.heavy = 'p';
        else if (r < 0.06 && this.chance(L.smart)) this.script = [{ [back]: 1 }, {}, { [back]: 1 }];
        else if (this.chance(L.attack)) { const c = me.c.combos[Math.floor(Math.random() * me.c.combos.length)].seq[0]; if (r < 0.85) p.tok = c; else { p.tap = 's'; p.f = r > 0.93 || me.id === 'bruno'; } }
        else p.hold = r < 0.4 ? back : r < 0.7 ? 'b' : '';
      } else if (dist < 330) {
        if (r < 0.16 && this.chance(L.smart)) this.script = [{ [fwd]: 1 }, {}, { [fwd]: 1 }];
        else if (r < 0.6) p.hold = fwd; else if (r < 0.72) { p.hold = fwd; p.jump = 1; }
        else if (r < 0.72 + 0.18 * L.attack && (me.id !== 'bruno' || foe.state === 'attack' && foe.phase === 'recovery' || this.chance(0.3))) { p.tap = 's'; p.f = me.id === 'volt' || me.id === 'zara' || me.id === 'kaito' && this.chance(0.4); p.d = me.id === 'bruno' && this.chance(0.4); }
        else p.hold = r > 0.93 ? back : '';
      } else if ((me.id === 'kaito' || me.id === 'volt') && r < 0.4 * L.attack + 0.08) { p.tap = 's'; p.d = me.id === 'volt'; }
      else { p.hold = fwd; if (r > 0.88) p.jump = 1; }
    }
    const p = this.plan;
    if (p.hold) out[p.hold] = 1;
    if (p.jump) { out.u = 1; p.jump = 0; }
    if (p.tok) { this.press(out, p.tok); p.tok = ''; }
    if (p.grab) { out.t = 1; p.grab = 0; if (p.hold === back) p.hold = ''; else out[back] = 0; }
    if (p.heavy) { out[p.heavy] = 1; out[fwd] = 0; out[back] = 1; p.heavy = ''; }
    if (p.obj) { out.o = 1; p.obj = 0; }
    if (p.tap) { out[p.tap] = 1; if (p.d) out.d = 1; if (p.f) out[fwd] = 1; p.tap = ''; }
    if (p.hold === fwd && dist < 100) out[fwd] = 0;
    return out;
  }
}
