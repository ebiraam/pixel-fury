// The fight itself: movement, attacks, blocking, combos, rounds. No graphics here.
const STAGE_W = 1500, WALL = 60, VIEW_W = 860, METER = 100, AMP_COST = 25, BREAK_COST = 75, OBJ_COST = 25, FLAWLESS = 6;
const NO_INPUT = { l: 0, r: 0, u: 0, d: 0, p: 0, k: 0, s: 0, x: 0, b: 0, t: 0, o: 0 }; // t = throw, o = use an object
const PRESS_LIFE = 18; // frames an early button press is remembered
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class Fighter {
  constructor(id, side) { this.id = id; this.c = CHARS[id]; this.side = side; this.wins = 0; this.meter = 0; this.reset(); }
  reset() {
    this.x = STAGE_W / 2 + (this.side ? 150 : -150); this.y = 0; this.vx = 0; this.vy = 0;
    this.face = this.side ? -1 : 1; this.hp = this.c.hp; this.state = 'idle'; this.t = 0;
    this.move = null; this.moveName = ''; this.landed = false; this.hitN = 0; this.lastHit = 0;
    this.chain = ''; this.stun = 0; this.combo = 0; this.comboDmg = 0; this.juggle = 0;
    this.shot = null; this.rush = null; this.grabbing = null; this.queue = []; this.dirs = [];
    this.held = NO_INPUT; this.guardT = 99; this.walkT = 0; this.walkDir = 0; this.lowHit = false; this.landT = 4; this.scale = 1; this.dashQ = null; this.dashDir = 0; this.amped = false; this.superHit = false; this.guarded = 0; this.blockGap = 99; this.neutral = false; this.restood = false;
  }
  set(s) { this.state = s; this.t = 0; }
  get grounded() { return this.y <= 0; }
  get free() { return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch' || this.state === 'guard'; }
  get reeling() { return this.state === 'hit' || this.state === 'launch' || this.state === 'held'; }
  get safe() {
    if (this.state === 'attack') return this.grabbing || this.move.super && this.phase === 'startup' || this.rush || this.t < (this.move.inv || 0);
    if (this.state === 'dash') return this.dashDir < 0 && this.t < 8;
    return ['down', 'getup', 'ko', 'win', 'held', 'breaker', 'vault'].includes(this.state);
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
    if (m.reach) f += (this.t - m.startup) * m.reach;
    if (m.wave) { f += (this.t - m.startup) * m.wave; n = Math.max(0, f - 130); }
    const a = this.x + n * this.face, z = this.x + f * this.face;
    return [Math.min(a, z), Math.max(a, z), this.y + b, this.y + t];
  }

  // ---------- reading buttons ----------
  read(i, frozen) {
    this.blockGap++; // a flawless block needs a fresh press, so tapping block over and over does not work
    if (!i.b) this.guardT = 99; else if (this.held.b) this.guardT++; else { this.guardT = this.blockGap > 14 && !i.slow ? 0 : 99; this.blockGap = 0; }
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
    const tok = q.dir === 'd' ? q.b.toUpperCase() : q.b, ch = this.chain + tok, L = this.c.combos;
    const done = L.find(c => c.seq === ch); if (done) return { name: 'finish', move: done.move, chain: ch };
    if (this.chain && !L.some(c => c.seq.startsWith(ch))) return null;
    const link = this.c.links[ch]; return link ? { name: 'link', move: link, chain: ch } : { name: stepName(this.chain, tok), chain: ch };
  }
  take(ok = () => true) { // first remembered press that can be used
    for (let i = 0; i < this.queue.length; i++) { const r = this.resolve(this.queue[i]); if (r && ok(r)) { this.queue.splice(0, i + 1); return r; } }
    return null;
  }
  start(r, w) {
    this.move = r.move || this.c.moves[r.name]; this.moveName = r.name; this.landed = false; this.hitN = 0; this.lastHit = 0;
    this.chain = r.chain || ''; this.rush = null; this.grabbing = null; this.amped = false; this.guarded = 0; this.set('attack');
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
  comboThrow(w, foe) { // Throw in the middle of a combo: pay one part of the bar and stand them up again, once for each combo
    const i = this.queue.findIndex(q => q.b === 't'), d = (foe.x - this.x) * this.face; if (i < 0 || !this.combo || this.y > 0 || foe.state !== 'hit' && foe.state !== 'launch' || foe.hp <= 0 || foe.superHit || this.queue.slice(0, i).some(q => this.resolve(q))) return false; // buttons pressed earlier come first
    if (this.restood || this.meter < AMP_COST) { this.queue.splice(i, 1); if (!this.restood) w.emit('poor', { f: this }); return false; }
    if (d < -20 || d > 175 || foe.y > 175) return false;
    this.meter -= AMP_COST; this.queue = []; this.start({ name: 'cthrow' }, w); this.restood = true; this.grabbing = { t: 0, x: foe.x, y: foe.y };
    foe.move = null; foe.moveName = ''; foe.rush = null; foe.queue = []; foe.set('held'); foe.face = -this.face; foe.vx = foe.vy = 0; w.emit('grab', { f: this }); w.emit('restand', { f: this }); return true;
  }
  breaker(w, foe) { // escape a combo in a burst of energy
    this.meter -= BREAK_COST; this.queue = []; this.set('breaker'); this.vx = 0; this.vy = this.y > 0 ? 5 : 0; this.juggle = 0; this.stun = 0;
    const dir = foe.x >= this.x ? 1 : -1; foe.move = null; foe.moveName = ''; foe.chain = ''; foe.queue = []; foe.rush = null; foe.vx = dir * 13; foe.combo = 0;
    if (foe.y > 0) { foe.set('launch'); foe.vy = 7; foe.juggle = 4; } else { foe.set('hit'); foe.stun = 26; foe.superHit = true; }
    for (const s of w.shots) if (s.owner === foe) s.dead = 1; w.strikes = w.strikes.filter(s => s.owner !== foe); w.stop = 16; w.emit('breaker', { f: this, x: this.x, y: this.y + 100 });
  }
  useObject(w, onlyVault) {
    const i = this.queue.findIndex(q => q.b === 'o'); if (i < 0) return false; this.queue.splice(i, 1);
    const p = w.near(this); if (!p || onlyVault && p.type !== 'vault') return false; if (this.meter < OBJ_COST) { w.emit('poor', { f: this }); return false; } this.meter -= OBJ_COST; p.wait = p.type === 'vault' ? 360 : w.opt.training ? 240 : 1e9;
    if (p.type === 'vault') { this.set('vault'); this.y = 0.1; this.vy = 21; this.vx = (p.x < STAGE_W / 2 ? 1 : -1) * 12; this.neutral = false; w.emit('vault', { f: this, p }); }
    else this.start({ name: 'toss' }, w);
    return true;
  }

  // ---------- one frame ----------
  step(w, foe) {
    const i = this.held, c = this.c; this.t++;
    if (this.free) {
      this.face = foe.x >= this.x ? 1 : -1; this.chain = '';
      const dq = this.dashQ; this.dashQ = null;
      if (foe.reeling && this.comboThrow(w, foe)) return this.move_(w);
      if (this.useObject(w)) return this.move_(w);
      const r = this.take();
      if (r) this.start(r, w);
      else if (dq && !i.b) { this.set('dash'); this.dashDir = dq.d; w.emit('dash', { f: this }); }
      else if (i.b) { if (this.state !== 'guard') this.set('guard'); this.vx = 0; }
      else if (i.u) { this.set('jump'); this.vy = c.jumpV; this.y = 0.1; this.vx = (i.r - i.l) * c.jumpX; this.neutral = i.r === i.l; w.emit('jump', { f: this }); }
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
      if (q) { this.queue = []; this.start({ name: q.b === 'k' ? 'akick' : this.neutral ? 'npunch' : 'apunch' }, w); this.neutral = false; } // a punch while jumping straight up launches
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
      this.y += this.vy; this.vy -= c.gravity * (this.state === 'launch' ? 1 + 0.13 * this.juggle : 1); // every hit in the air makes the fall heavier
      if (this.y <= 0) {
        this.y = 0; this.vy = 0;
        if (this.state === 'vault') this.set('land'); else if (this.state === 'launch') { this.set('down'); w.emit('thud', { f: this }); }
        else if (this.state === 'ko') { this.t = 0; w.emit('thud', { f: this }); }
        else if (this.state === 'jump' || this.state === 'attack') { this.landT = Math.max(this.move && this.move.landRec || 4, this.guarded < 0 ? 20 : 0); this.move = null; this.moveName = ''; this.chain = ''; this.set('land'); w.emit('land', { f: this }); }
      }
    }
    this.x = clamp(this.x, WALL, STAGE_W - WALL);
  }
  charge(n) { this.meter = Math.min(METER, this.meter + n); }

  stepAttack(w, foe) {
    const m = this.move, end = Math.max(m.startup + m.active + m.recovery, m.special && this.guarded > 0 ? this.guarded + m.block + 15 : 0), live = w.phase === 'fight';
    if (this.grabbing) { // carry the other fighter, then throw
      if (m.restand) { // pull them down onto their feet
        const g = this.grabbing, q = Math.min(1, ++g.t / 10), to = clamp(this.x + this.face * 74, WALL, STAGE_W - WALL); this.vx = 0; this.t = m.startup + 1; foe.x = g.x + (to - g.x) * q; foe.y = g.y * (1 - q);
        if (g.t >= 18 || !live) { this.grabbing = null; this.t = end - 1; foe.y = 0; if (live) w.hit(this, foe, { ...m, stop: 8, sure: 1 }, { x: foe.x - this.face * 14, y: 100 }, this.x); else { foe.set('hit'); foe.stun = 12; } }
        return;
      }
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
    if (m.warp && this.t === m.startup - 2) { // step out of the shadows on the other side
      const x0 = this.x, side = foe.x >= x0 ? 1 : -1; let x = foe.x + side * 84; if (x < WALL || x > STAGE_W - WALL) x = foe.x - side * 84; this.x = x; this.face = foe.x >= x ? 1 : -1; w.emit('warp', { f: this, x0, x1: x });
    }
    if (m.pillar && this.t === m.startup) w.strikes.push({ owner: this, m, x: clamp(foe.x + foe.vx * 5, this.x - m.pillar, this.x + m.pillar), t: 0, at: m.wait, r: 62, last: 1, kind: m.kind || 'fire' });
    if (m.rise) { if (this.t === m.startup) { this.y = Math.max(this.y, 0.1); this.vy = m.rise; this.vx = 3.4 * this.face; } else if (this.t < m.startup) this.vx = 0; }
    else if (!m.air) {
      if (m.spin || m.creep) this.vx = act ? (m.spin || m.creep) * this.face : 0;
      else if (m.dash) this.vx = act && !this.landed ? m.dash * this.face : this.vx * 0.8;
      else this.vx = this.t >= m.startup - 3 && this.t < m.startup + 1 ? m.lunge * this.face : this.vx * 0.7;
    }
    if (m.shot && this.t === m.startup) {
      const s = { owner: this, x: this.x + 66 * this.face, y: m.shot.y, dir: this.face, m, kind: m.shot.kind, r: m.shot.r, left: m.shot.hits, wait: 0, t: 0 };
      this.shot = s; w.shots.push(s); w.emit('shot', { f: this });
    }
    if (m.storm && act && (this.t - m.startup) % 12 === 0) { const n = (this.t - m.startup) / 12; if (n < m.storm) w.strikes.push({ owner: this, m, x: foe.x + foe.vx * 8, t: 0, at: 16, r: 66, last: n === m.storm - 1, kind: m.kind || (m.rocket ? 'rocket' : 'bolt') }); }
    if (m.grab && act && !this.landed && live) {
      const d = (foe.x - this.x) * this.face;
      if (d > 0 && d < m.grab && foe.grounded && (foe.free || foe.state === 'dash' && !foe.safe || foe.state === 'attack' && !foe.safe)) {
        this.landed = true; this.grabbing = { t: 0 }; foe.move = null; foe.moveName = ''; foe.rush = null; foe.set('held'); foe.face = -this.face; foe.vx = 0; w.emit('grab', { f: this });
      }
    }
    if (m.amp && !m.grab && (this.landed || m.shot && this.t > m.startup) && this.t >= m.startup + 1 && this.amplify(w)) return;
    if (m.amped && m.rise && m.launch && this.landed && foe.state === 'launch' && this.t > m.startup + 3) { const q = this.queue.find(q => q.b === 'p' || q.b === 'k'); if (q) { this.queue = []; this.vx = this.face * 3; this.start({ name: q.b === 'k' ? 'akick' : 'apunch' }, w); return; } } // an amplified rise can go on in the air
    if (m.launch && this.landed && foe.state === 'launch' && this.grounded) { // after a launcher: jump after them, or recover early
      if (this.held.u && this.t >= m.startup + 2) { this.move = null; this.moveName = ''; this.chain = ''; this.set('jump'); this.vy = this.c.jumpV * 0.92; this.y = 0.1; this.vx = this.face * 2.4; this.neutral = false; w.emit('jump', { f: this }); return; }
      if (this.t >= m.startup + m.active + 5 && !this.queue.some(q => q.b === 's' || q.b === 'x')) this.t = end;
    }
    if (this.landed && !m.super && this.t >= m.startup + 1 && this.comboThrow(w, foe)) return;
    // Once a hit connects, the next button of a combo, a special or a super may interrupt this move.
    if (this.landed && this.t >= m.startup + 1 && !m.super && !m.grab && !m.special) {
      if (m.air) { if ((this.moveName === 'apunch' || this.moveName === 'npunch') && this.queue.some(q => q.b === 'k')) { this.queue = []; this.start({ name: 'akick' }, w); return; } }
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
    for (const f of this.f) { const foe = f === a ? b : a; if (!foe.reeling) { f.combo = 0; f.comboDmg = 0; f.restood = false; } }
    if (this.phase === 'ko') { if (this.winner && this.t > 70 && this.winner.free) this.winner.set('win'); if (this.t > 200) this.nextRound(); }
  }
  refill() { for (const f of this.f) { if (f.free && f.hp < f.c.hp) f.hp = Math.min(f.c.hp, f.hp + 25); f.meter = Math.min(METER, f.meter + 0.6); } }
  touches(at, df) {
    const h = at.hitbox(); if (!h || df.safe || at.move.level === 'high' && df.grounded && df.crouching) return null; // highs pass over a crouching fighter
    const u = df.hurtbox(); if (h[0] > u[1] || h[1] < u[0] || h[2] > u[3] || h[3] < u[2]) return null;
    return { x: at.face > 0 ? clamp(h[1], u[0], df.x) : clamp(h[0], df.x, u[1]), y: (Math.max(h[2], u[2]) + Math.min(h[3], u[3])) / 2 };
  }

  hit(at, df, m, p, from) {
    const dir = df.x >= from ? 1 : -1, near = !m.shot && !m.storm && (!m.pillar || at.move === m.src); // near: the attacker is still in this move
    if (df.state === 'attack' && df.move.counter && df.phase === 'active' && !m.sure) { // a counter stance turns the hit around
      this.stop = Math.max(this.stop, 14); df.charge(6); this.emit('parry', { f: df, x: p.x, y: p.y }); if (!near || m.pillar) return;
      if (at.grounded) { at.move = null; at.moveName = ''; at.chain = ''; at.queue = []; at.set('hit'); at.stun = 26; at.vx = 0; at.superHit = true; } else at.vx = -dir * 2;
      df.face = -dir; df.start({ name: 'riposte', move: df.move.counter }, this); return;
    }
    if (near) { at.landed = true; at.hitN++; at.lastHit = at.t; }
    const more = m.hits && at.hitN < m.hits; // not the last hit of a multi-hit move
    if (!m.sure && df.canBlock(m.level)) {
      const perfect = df.guardT <= FLAWLESS, tough = m.special || m.super;
      df.set('block'); df.stun = perfect ? 3 : m.block; df.vx = m.pull ? -dir * Math.max(0, Math.abs(df.x - at.x) - 88) * 0.163 : dir * m.push * (perfect ? 0.2 : tough ? 0.45 : 0.8);
      if (tough && !perfect) df.hp = Math.max(1, df.hp - Math.round(m.dmg * 0.12));
      df.charge(perfect ? 14 : 3); if (!m.super) at.charge(1.5);
      if (near || m.shot && at.move === m && Math.abs(df.x - at.x) < 200) at.guarded = at.t || 1; // specials: at.guarded keeps the attacker open long enough to be punished
      if (perfect && near && !m.wave && !m.pillar && at.state === 'attack') { // flawless: the attack stops and the attacker is open
        if (at.grounded) { at.move = null; at.moveName = ''; at.chain = ''; at.queue = []; at.rush = null; at.set('hit'); at.stun = 24; at.vx = -dir * 2.5; at.superHit = true; } else { at.guarded = -1; at.vx = -dir * 3; }
      }
      this.stop = Math.max(this.stop, Math.ceil(m.stop * 0.6) + (perfect ? 7 : 0));
      this.emit('block', { f: df, x: p.x, y: p.y, perfect });
    } else {
      if (df.guarded && (df.state === 'attack' && df.phase === 'recovery' || df.state === 'land')) this.emit('punish', { f: at });
      df.superHit = !!m.super; if (m.amped && m.launch) df.juggle = Math.min(df.juggle, 1);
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
        if (df.state === 'launch') df.juggle += m.super ? 0 : more ? 0.5 : 1; else df.juggle = (air ? 1 : 0) + (at.restood ? 1 : 0);
        df.set(dead ? 'ko' : 'launch'); df.y = Math.max(df.y, 0.1);
        const k = Math.max(m.super ? 0.55 : 0.2, 1 - 0.15 * df.juggle); // each hit launches lower, until the combo drops by itself
        df.vy = dead ? 12 : more ? 6 * k : Math.max(2.5, (m.vy || 8) * k); df.vx = dir * (dead ? 7 : more ? 3 : m.push * 0.7);
        if (m.swap && !dead) df.vx = -dir * (Math.abs(df.x - at.x) + 105) * df.c.gravity * (1 + 0.13 * df.juggle) / (2 * df.vy + 6); // thrown over the attacker
      } else { df.set('hit'); df.stun = Math.max(9, (m.stun || 20) - (m.super || m.restand ? 0 : 2 * Math.max(0, at.combo - 6))); df.vx = m.pull ? -dir * Math.max(0, Math.abs(df.x - at.x) - 88) * 0.163 : dir * m.push; }
      if (m.drain) { const n = Math.min(df.meter, m.drain); df.meter -= n; at.charge(n); }
      if (m.flurry && !dead) at.rush = { n: 0, t: 0 };
      this.stop = Math.max(this.stop, more ? 4 : m.stop);
      this.emit('hit', { f: df, by: at, x: p.x, y: p.y, power: dmg, dir, big: m.super && !m.hold || m.quake, kind: m.field || m.storm && !m.rocket && !m.kind || at.id === 'volt' && !m.toss && (m.special || m.shot) ? 'zap' : '' });
      if (m.finisher) this.emit('combo', { f: at, name: m.finisher, hits: at.combo });
    }
    if (at.grounded && !m.dash && near && !m.pillar && !m.sure && (df.x <= WALL + 4 || df.x >= STAGE_W - WALL - 4)) at.x -= dir * m.push * 2; // against the edge the attacker slides back
  }

  stepShots() {
    for (const s of this.shots) {
      const foe = s.owner === this.a ? this.b : this.a, big = !!s.m.super; s.t++; if (s.wait > 0) s.wait--;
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
      const bp = p.m.super, bq = q.m.super; if (!bp || bq) p.dead = 1; if (!bq || bp) q.dead = 1; this.emit('break', { x: (p.x + q.x) / 2, y: p.y });
    }
    for (const s of this.shots) if (s.dead && s.owner.shot === s) s.owner.shot = null;
    this.shots = this.shots.filter(s => !s.dead);
  }
  stepStrikes() {
    for (const s of this.strikes) {
      s.t++; const foe = s.owner === this.a ? this.b : this.a;
      if (s.t === s.at) { this.emit('strike', { x: s.x, kind: s.kind, m: s.m }); if (!foe.safe && Math.abs(foe.x - s.x) < s.r) this.hit(s.owner, foe, { ...s.m, src: s.m, knock: s.last, stop: s.last && s.m.super ? 16 : 6 }, { x: foe.x, y: foe.y + 110 }, s.m.pillar ? s.owner.x : foe.x - s.owner.face * 10); }
    }
    this.strikes = this.strikes.filter(s => s.t < s.at + 12);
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
  easy: { think: 28, block: 0.2, smart: 0.3, attack: 0.36, combo: 0.2, react: 13, flawless: 0.03, stance: 0.06 },
  normal: { think: 16, block: 0.5, smart: 0.6, attack: 0.6, combo: 0.55, react: 8, flawless: 0.08, stance: 0.14 },
  hard: { think: 9, block: 0.8, smart: 0.88, attack: 0.8, combo: 0.92, react: 4, flawless: 0.15, stance: 0.24 },
};
class AI {
  constructor(level) { this.L = LEVELS[level]; this.wait = 0; this.plan = {}; this.seen = null; this.guard = false; this.route = null; this.at = null; this.script = []; this.once = {}; this.want = ''; }
  first(key, tag, p) { if (this.once[key] === tag) return false; this.once[key] = tag; return this.chance(p); } // roll the dice only once for each situation
  chance(p) { return Math.random() < p; }
  special(out, k, fwd) { out.s = 1; if (k === 'd') out.d = 1; else if (k === 'f') out[fwd] = 1; }
  press(out, tok) { out[tok.toLowerCase()] = 1; if (tok === tok.toUpperCase()) out.d = 1; }
  starter(me, out, want) { // the first button of a combo that has what is wanted. Highs miss a crouching opponent
    const T = me.c.combos.filter(c => want === 'launch' ? c.move.launch : want ? c.levels.includes(want) && c.levels[0] !== 'high' : true), c = T[Math.floor(Math.random() * T.length)]; this.want = want; this.press(out, (c || me.c.combos[0]).seq[0]);
  }
  useObject(me, foe, w, dist) {
    const p = w.near(me); if (!p || me.meter < OBJ_COST || me.meter >= METER) return false; const L = this.L;
    return p.type === 'toss' ? dist > 190 && !foe.safe && this.chance(L.smart * 0.5) : dist < 170 && this.chance(L.smart * 0.35);
  }
  think(me, foe, w) {
    const L = this.L, out = { ...NO_INPUT }, dir = foe.x >= me.x ? 1 : -1, dist = Math.abs(foe.x - me.x), fwd = dir > 0 ? 'r' : 'l', back = dir > 0 ? 'l' : 'r';
    const shot = foe.shot, storm = w.strikes.find(s => s.owner === foe), threat = storm || (foe.state === 'attack' && !foe.move.shot && foe.phase !== 'recovery' ? foe.move : shot);
    if (threat && threat !== this.seen) { this.seen = threat; this.guard = this.chance(L.block); this.lowRight = this.chance(L.smart); this.hop = this.chance(0.35); this.ace = this.chance(L.flawless); this.calm = !!me.c.moves.sd.counter && this.chance(L.stance); this.reactAt = w.t + L.react; }
    if (!threat) this.seen = null;
    // being thrown: break free if quick enough. In a combo: spend power to escape.
    if (me.state === 'held') { if (foe.grabbing && !foe.move.restand && foe.grabbing.t === 1) this.tech = this.chance(L.smart * 0.5) ? L.react + 2 : 0; if (this.tech && foe.grabbing && foe.grabbing.t === this.tech) out.t = 1; return out; }
    if (me.reeling) { if (me.canBreak && foe.combo >= 3 && this.first('break', w.round + '/' + Math.floor((w.t - me.t) / 40), L.smart * (me.hp < me.c.hp * 0.45 ? 0.3 : 0.1))) out.x = 1; return out; }
    if (this.script.length) { const q = this.script.shift(); if (me.free || me.state === 'dash') return { ...out, ...q }; this.script = []; }
    if (threat && this.calm && threat !== shot && !storm && !threat.grab && me.free && dist < 190 && w.t >= this.reactAt - 3) { this.calm = false; out.s = out.d = 1; return out; } // Master Goh waits for the attack
    if (threat && this.guard && w.t >= this.reactAt && (me.free || me.state === 'block')) {
      const lv = (threat.m || threat).level, gap = shot === threat ? (me.x - shot.x) * shot.dir : 0;
      if (shot === threat ? gap > 0 && gap < 210 : storm || dist < 220 || threat.dash && dist < 420 || threat.wave || threat.warp || threat.pillar || threat.reach && dist < 420) {
        if (threat.grab && this.lowRight) { out.u = 1; out[back] = 1; return out; }
        if (shot === threat && shot.kind !== 'tsunami' && this.hop && gap > 110) { out.u = 1; out[fwd] = 1; return out; }
        out.b = 1; out.slow = !this.ace; if (lv === 'low') out.d = +this.lowRight; else if (lv === 'overhead') out.d = +!this.lowRight; return out;
      }
    }
    if (me.state === 'attack') { // continue a combo after a hit
      const M = me.move; if (M.amp && me.meter >= AMP_COST && me.meter < METER && (me.grabbing && me.grabbing.t > 4 || foe.reeling && !foe.safe && (me.landed || M.shot && me.t > M.startup)) && this.first('amp', M.name + (w.t - me.t), L.combo * 0.6)) { out.s = 1; return out; }
      if (M.amped && M.rise && M.launch && me.landed && foe.state === 'launch' && this.first('rise', w.t - me.t, L.combo)) { out.p = 1; return out; }
      if (M.launch && !M.amped && !M.air && me.landed && foe.state === 'launch' && this.first('air', w.t - me.t, L.combo * 0.4)) { out.u = 1; return out; }
      if (!me.landed || !foe.reeling || me.move === this.at) return out;
      if (me.t < me.move.startup + 1) return out;
      this.at = me.move;
      if (!me.chain) { if (me.move.special && me.meter >= METER && this.chance(L.smart * 0.5)) out.x = 1; return out; }
      if (me.meter >= AMP_COST && !me.restood && me.meter < METER && (me.move.finisher || me.combo > 2) && !me.move.air && this.first('stand', w.t - me.t, L.combo * 0.22)) { out.t = 1; return out; }
      if (me.chain.length === 1) { const R = me.c.combos.filter(c => c.seq.startsWith(me.chain)), Q = R.filter(c => this.want === 'launch' ? c.move.launch : this.want && c.levels.includes(this.want)), T = Q.length ? Q : R; this.route = T.length && this.chance(this.want ? Math.max(L.combo, L.smart) : L.combo) ? T[Math.floor(Math.random() * T.length)] : null; this.want = ''; }
      if (me.meter >= METER && me.chain.length > 1 && this.chance(L.smart * 0.6)) { out.x = 1; return out; }
      if (me.move.finisher) { if (this.chance(L.combo * 0.6)) this.special(out, foe.state === 'launch' ? me.c.ai.air : me.c.ai.near[0], fwd); }
      else if (this.route && this.route.seq.startsWith(me.chain)) this.press(out, this.route.seq[me.chain.length]);
      else if (this.chance(L.combo * 0.3)) out.s = 1;
      return out;
    }
    this.at = null; if (me.free && me.restood && foe.state === 'hit' && this.first('again', w.t - foe.t, L.combo)) { this.starter(me, out, ''); return out; } // the combo goes on after a combo throw
    if (me.state === 'jump' && foe.state === 'launch' && dist < 130 && Math.abs(foe.y - me.y) < 90) { out[me.vy > 0 ? 'p' : 'k'] = 1; return out; }
    if (me.state === 'jump' && me.neutral && dist < 120 && me.vy < 3 && this.first('drop', w.t - me.t, L.smart)) { out.p = 1; return out; }
    if (me.state === 'jump') { if (dist < 150 && me.vy < 2 && this.chance(0.3)) out[this.chance(0.7) ? 'k' : 'p'] = 1; return out; }
    if (!me.free) return out;
    const open = foe.guarded && (foe.state === 'attack' && foe.phase === 'recovery' || foe.state === 'land') || foe.state === 'hit' && foe.superHit && !me.combo; // the foe is open after a blocked special or a flawless block
    if (open && dist < 150 && this.first('punish', w.round + '/' + (w.t - foe.t), L.smart)) { if (dist < 118 && this.chance(L.combo * 0.6)) this.starter(me, out, 'launch'); else out[this.chance(0.5) ? 'p' : 'k'] = 1; this.wait = 6; return out; }
    if (--this.wait <= 0) {
      this.wait = L.think * (0.6 + Math.random() * 0.8); const p = this.plan = {}, r = Math.random();
      if (me.meter >= METER && !foe.safe && foe.y <= 0 && dist < 320 && this.chance(L.smart * (foe.state === 'attack' ? 0.5 : 0.1))) p.tap = 'x';
      else if (this.useObject(me, foe, w, dist)) p.obj = 1;
      else if (foe.state === 'launch' && !foe.safe && foe.y < 200 && dist < 165 && this.chance(L.combo * 0.8)) p.tok = foe.y > 110 ? 'k' : 'p';
      else if (foe.y > 30 && dist < 170 && this.chance(L.smart)) { if (me.c.ai.up) p.sp = me.c.ai.up; else p.tok = 'p'; }
      else if (foe.safe || foe.state === 'launch') p.hold = dist < 170 ? back : dist > 260 ? fwd : '';
      else if (dist < 135) {
        if ((foe.state === 'guard' || foe.state === 'block') && this.chance(L.smart * 0.6)) { if (me.id === 'bruno') p.sp = 'f'; else { p.grab = 1; p.hold = this.chance(me.x < 260 || me.x > STAGE_W - 260 ? 0.7 : 0.25) ? back : ''; } }
        else if (foe.state === 'guard' && this.chance(L.smart)) { if (foe.held.d) p.want = 'overhead'; else p.tok = 'K'; } // open up the guard: overhead or low
        else if (this.chance(0.05 * L.attack)) this.script = [{ u: 1 }];
        else if (this.chance(0.1 * L.attack)) p.grab = 1;
        else if (this.chance(0.12 * L.attack)) p.want = 'launch';
        else if (r < 0.06 && this.chance(L.smart)) this.script = [{ [back]: 1 }, {}, { [back]: 1 }];
        else if (this.chance(L.attack)) { const c = me.c.combos[Math.floor(Math.random() * me.c.combos.length)].seq[0]; if (r < 0.85) p.tok = c; else p.sp = me.c.ai.near[r > 0.93 && me.c.ai.near[1] ? 1 : 0]; }
        else p.hold = r < 0.4 ? back : r < 0.7 ? 'b' : '';
      } else if (dist < 330) {
        if (r < 0.16 && this.chance(L.smart)) this.script = [{ [fwd]: 1 }, {}, { [fwd]: 1 }];
        else if (r < 0.6) p.hold = fwd; else if (r < 0.72) { p.hold = fwd; p.jump = 1; }
        else if (r < 0.72 + 0.18 * L.attack && (me.id !== 'bruno' || foe.state === 'attack' && foe.phase === 'recovery' || this.chance(0.3))) p.sp = me.c.ai.mid[Math.floor(Math.random() * me.c.ai.mid.length)];
        else p.hold = r > 0.93 ? back : '';
      } else if (me.c.ai.far && r < 0.4 * L.attack + 0.08) p.sp = me.c.ai.far;
      else { p.hold = fwd; if (r > 0.88) p.jump = 1; }
    }
    const p = this.plan;
    if (p.hold) out[p.hold] = 1;
    if (p.jump) { out.u = 1; p.jump = 0; }
    if (p.tok) { this.press(out, p.tok); p.tok = ''; }
    if (p.grab) { out.t = 1; p.grab = 0; if (p.hold === back) p.hold = ''; else out[back] = 0; }
    if (p.want) { out[fwd] = out[back] = 0; this.starter(me, out, p.want); p.want = ''; }
    if (p.obj) { out.o = 1; p.obj = 0; }
    if (p.sp) { out[back] = 0; this.special(out, p.sp, fwd); p.sp = ''; }
    if (p.tap) { out[p.tap] = 1; p.tap = ''; }
    if (p.hold === fwd && dist < 100) out[fwd] = 0;
    return out;
  }
}
