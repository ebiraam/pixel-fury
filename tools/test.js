// Checks the fight rules: every string connects, every special works with its real input, and computer matches always finish.
// Run from the main folder: node tools/test.js   (add: all = list every check, rules or matches = run only that part)
const fs = require('fs'), vm = require('vm'), { Worker, isMainThread, workerData } = require('worker_threads'), path = require('path');
const ARGS = isMainThread ? process.argv.slice(2) : workerData;
if (isMainThread && !ARGS.includes('rules') && !ARGS.includes('matches')) { new Worker(__filename, { workerData: ['matches', ...ARGS] }); ARGS.push('rules'); } // both parts at the same time
vm.runInThisContext(['moves', 'data', 'sim'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n') + '\n;globalThis.T={World,AI,CHARS,ROSTER,EVERYONE,SLOTS,NO_INPUT,TECH,LEVELS,STAGE_W,WALL,VIEW_W};');
const { World, AI, CHARS, ROSTER, EVERYONE, SLOTS, NO_INPUT, TECH, VIEW_W } = T;
let bad = 0, good = 0; const ok = (n, v, x = '') => { if (!v) bad++; else good++; if (!v || ARGS.includes('all')) console.log(v ? 'ok  ' : 'FAIL', n, x); };
// plan maps a frame to player 1's buttons, plan2 to player 2's
const run = (id, dist, plan, plan2 = () => ({}), setup = () => {}, n = 200, foe = 'kaito') => {
  const w = new World(id, foe, { training: 1 }); w.phase = 'fight'; w.stop = 0; w.a.x = 700; w.b.x = 700 + dist; w.a.meter = 0; setup(w); w.log = []; w.top = 0; w.max = 0; w.events = [];
  for (let t = 0; t < n; t++) { w.step({ ...NO_INPUT, ...plan(t, w) }, { ...NO_INPUT, ...plan2(t, w) }); for (const e of w.events) { w.log.push(e); if (e.type === 'hit') w.max = Math.max(w.max, e.by.combo); } w.events = []; w.top = Math.max(w.top, w.b.y); }
  return w;
};
const got = (w, t, f = () => 1) => w.log.filter(e => e.type === t && f(e)).length, hurt = w => got(w, 'hit', e => e.f === w.b), hurtA = w => got(w, 'hit', e => e.f === w.a);
const DIR = { f: 'r', b: 'l', d: 'd', u: 'u' }, tokIn = t => ({ [t.slice(-1)]: 1, ...(t.length > 1 ? { [DIR[t[0]]]: 1 } : {}) });
const easy = k => ({ s: 1, ...(k === 'n' ? {} : { [DIR[k]]: 1 }) }); // the easy special button
const string = (id, toks, { gap = 9, after = () => ({}), setup, plan2, n = 190, dist = 95, foe } = {}) => { let i = 0, wait = 0; return run(id, dist, (t, w) => { if (i < toks.length) { if (t > 4 && --wait <= 0) { wait = gap; return tokIn(toks[i++]); } return {}; } return after(t, w); }, plan2, setup, n, foe); };
const motion = (key, at = 4, side = 1) => t => { const K = { ...DIR }; if (side < 0) { K.f = 'l'; K.b = 'r'; } const q = t - at; if (q >= 0 && q < 4) return { [K[key[0]]]: 1 }; if (q >= 6 && q < 10) return { [K[key[1]]]: 1 }; if (q === 11) return { [key[2]]: 1 }; return {}; };

function rules() {
  // ---------- strings ----------
  for (const id of EVERYONE) {
    const C = CHARS[id];
    for (const c of C.combos) for (const dist of [92, 112]) for (const gap of [7, 13]) { const w = string(id, c.toks, { dist, gap, n: 230 }), e = w.log.find(e => e.type === 'combo'); ok(`string ${id} ${c.seq} dist ${dist} gap ${gap}`, e && e.name === c.name && e.hits === c.toks.length, e ? e.name + ' ' + e.hits : 'missed after ' + w.max); }
    const used = new Set(C.combos.flatMap(c => c.toks.map(t => t.slice(-1)))); ok('strings use all four attack buttons ' + id, used.size === 4); ok('ten or more strings ' + id, C.combos.length >= 10);
    ok('five or more specials ' + id, SLOTS.every(k => C.moves['s' + k] && C.specials[k].amp)); ok('five different inputs ' + id, Object.keys(C.inputs).length === 5);
    ok('a launcher and an overhead string ' + id, C.lifts.length >= 1 && C.combos.some(c => c.levels.includes('overhead') && !c.levels.slice(0, c.levels.indexOf('overhead')).includes('high'))); ok('no string hides another ' + id, !C.combos.some(a => C.combos.some(b => a !== b && b.seq.startsWith(a.seq))));
    for (const b of ['1', '2', '3', '4', 'd1', 'd2', 'd3', 'd4']) { const w = run(id, 92, t => t === 5 ? tokIn(b) : {}, undefined, undefined, 60); ok(`${id} ${b} lands`, hurt(w) >= 1); }
    for (const b of ['1', '2', '3', '4']) { let hit = 0; for (let z = 16; z < 44 && !hit; z += 2) hit = hurt(run(id, 200, t => t === 4 ? { u: 1, r: 1 } : t === z ? { [b]: 1 } : {}, undefined, undefined, 90)); ok(`${id} jumping ${b} lands`, hit); }
  }
  ok('everyone has their own strings', new Set(EVERYONE.map(id => CHARS[id].combos.map(c => c.seq + c.name).join())).size === EVERYONE.length);
  for (const b of ['1', '2', '3', '4']) ok('everyone has their own ' + b, new Set(EVERYONE.map(id => CHARS[id].base[b])).size === EVERYONE.length);
  { const names = EVERYONE.flatMap(id => SLOTS.map(k => CHARS[id].specials[k].name)); ok('no special name is used twice', new Set(names).size === names.length, names.length); }
  // ---------- specials: the real inputs, from both sides ----------
  for (const id of EVERYONE) for (const k of SLOTS) {
    const S = CHARS[id].specials[k], name = 's' + k;
    for (const side of [1, -1]) { let used = ''; run(id, 200 * side, (t, w) => { if (w.a.moveName[0] === 's' && w.a.state === 'attack') used = used || w.a.moveName; return motion(S.key, 4, side)(t); }, undefined, undefined, 60); ok(`input ${id} ${S.key} side ${side}`, used === name, used); }
    if (!S.buff && !S.heal && !S.counter && !S.trap) { let best = 0; for (const dist of [92, 130, 200, 300]) { const w = run(id, dist, t => t === 4 ? easy(k) : {}, undefined, undefined, 170); best = Math.max(best, hurt(w)); } ok(`${id} ${S.name} lands`, best >= 1, best); }
    if (S.shot || S.pillar) ok(`${id} ${S.name} reaches far`, hurt(run(id, 330, t => t === 4 ? easy(k) : {}, undefined, undefined, 170)) >= 1);
  }
  for (const id of EVERYONE) { const w = run(id, 95, t => t === 4 ? { x: 1 } : {}, undefined, w => { w.a.meter = 100; }, 300); ok('super ' + id, hurt(w) >= 1 && w.b.hp <= w.b.c.hp, hurt(w)); }
  // ---------- amplify ----------
  const lure = (id, k) => CHARS[id].specials[k].counter ? t => t === 6 ? { 1: 1 } : {} : undefined;
  for (const id of EVERYONE) for (const k of SLOTS) {
    const S = CHARS[id].specials[k], fx = S.amp.effect; if (S.trap) continue; let res = null, seen = [];
    for (const dist of [92, 118, 170, 230]) { let used = 0; const w = run(id, dist, (t, w) => { if (t === 3) return easy(k); if (!used && t > 4 && w.a.state === 'attack' && (S.buff || S.heal ? w.a.t > S.startup + (S.heal ? S.active : 1) : w.a.grabbing ? w.a.grabbing.t > 5 : w.a.landed && !(S.leap && w.a.y > 60) || (S.shot || S.pillar) && w.b.reeling)) { used = 1; return { a: 1 }; } return {}; }, lure(id, k), w => { w.opt = {}; w.a.meter = 60; w.b.meter = 60; if (S.heal) w.a.hp = 500; }, 190);
      const i = w.log.findIndex(e => e.type === 'amp'); if (i < 0) continue; const h = w.log.slice(i).filter(e => e.type === 'hit' && e.f === w.b), pw = h.reduce((p, e) => p + e.power, 0);
      const v = S.buff ? w.log.slice(i).some(e => e.type === 'buff') : S.heal ? w.a.hp > 620 : h.length > 0 && (fx === 'launch' ? w.top > 60 : fx === 'swap' ? (w.b.x - w.a.x) * 1 < 0 : fx === 'hard' ? pw >= 45 : fx === 'drain' ? w.b.meter < 45 : true); seen.push(dist + ':' + h.length + '/' + pw + '/' + Math.round(w.top) + '/' + Math.round(w.b.x - w.a.x)); res = res || v; }
    ok(`amplify ${id} ${S.name} ${fx}`, res, seen.join(' '));
  }
  { let w = run('kaito', 100, t => t === 3 ? easy('f') : t > 12 && t % 4 === 0 ? { a: 1 } : {}, undefined, w => { w.opt = {}; w.a.meter = 10; }, 60); ok('no amplify without power', !got(w, 'amp')); }
  // ---------- specials are open after a block ----------
  for (const id of EVERYONE) for (const k of SLOTS) { const m = CHARS[id].specials[k]; if (m.grab || m.counter || m.buff || m.heal || m.trap) continue; let hit = 0;
    for (const dist of m.shot && m.shot.arc ? [95, 200] : [95]) for (const btn of [{ 1: 1 }, { 3: 1 }, { 1: 1, d: 1 }, { 3: 1, d: 1 }, { 4: 1 }]) { let pressed = 0; const w = run(id, dist, t => t === 3 ? easy(k) : {}, (t, w) => { const M = w.a.move, low = M && M.level === 'low' || w.shots.some(s => s.m.level === 'low'), done = got(w, 'block'), busy = w.a.state !== 'attack' || w.a.phase === 'recovery'; if (done && busy && !w.shots.length && w.b.state !== 'block' && w.b.y <= 0) return pressed++ ? {} : { ...btn }; return { b: 1, d: low ? 1 : 0, slow: 1 }; }, undefined, 150); if (hurtA(w) && got(w, 'punish') && !hurt(w)) hit = 1; }
    if (m.shot) continue; ok(`open after a block: ${id} ${m.name}`, hit); }
  // ---------- blocking ----------
  for (const id of EVERYONE) for (const c of CHARS[id].combos) {
    const go = mode => string(id, c.toks, { n: 150, dist: 92, plan2: (t, w) => { const M = w.a.move, low = M && M.level === 'low'; return { b: 1, slow: 1, d: mode === 'right' ? +!!low : mode === 'low' ? 1 : 0 }; } }), a = go('right');
    ok(`right block stops ${id} ${c.seq}`, !hurt(a) && got(a, 'block') === c.toks.length, got(a, 'block') + ' ' + hurt(a)); if (c.levels.includes('low')) ok(`  a low opens a standing block ${id} ${c.seq}`, hurt(go('high'))); if (c.levels.includes('overhead') && !c.levels.slice(0, c.levels.indexOf('overhead')).includes('high')) ok(`  an overhead opens a crouching block ${id} ${c.seq}`, hurt(go('low')));
  }
  { let w = run('kaito', 95, t => t === 10 ? { 3: 1 } : {}, t => ({ b: t >= 14 ? 1 : 0 }), w => { w.opt = {}; }, 90); ok('flawless block just before the hit', w.log.some(e => e.type === 'block' && e.perfect)); w = run('kaito', 95, t => t === 10 ? { 3: 1 } : {}, t => ({ b: t >= 3 ? 1 : 0 }), undefined, 60); ok('early block is a normal block', w.log.some(e => e.type === 'block' && !e.perfect)); }
  // ---------- everything the players asked for ----------
  for (const s of [1, -1]) { const far = VIEW_W - 110; const w = run('kaito', far * s, t => ({ [s > 0 ? 'l' : 'r']: t % 26 === 4 || t % 26 === 8 ? 1 : 0 }), undefined, w => { w.a.x = 750 - s * 200; w.b.x = w.a.x + far * s; w.b0 = w.b.x; }, 160); w.moved = Math.abs(w.b.x - w.b0); ok('back dash at full distance does not drag the other fighter, side ' + s, w.moved < 1, w.moved); }
  { const w = run('kaito', 740, t => ({ l: 1 }), undefined, undefined, 120); ok('walking away stops at the edge too', Math.abs(w.b.x - 1440) < 1 && w.a.x >= 1440 - (VIEW_W - 110) - 1, w.a.x + ' ' + w.b.x); }
  // ---------- throws ----------
  { let w = run('kaito', 90, t => t === 5 ? { t: 1 } : {}); ok('forward throw', got(w, 'grab') === 1 && hurt(w) === 1 && w.b.x > w.a.x); w = run('kaito', 90, t => t === 5 ? { t: 1, l: 1 } : {}); ok('back throw switches sides', hurt(w) === 1 && w.b.x < w.a.x);
    w = run('kaito', 90, t => t === 5 ? { t: 1 } : {}, (t, w) => w.a.grabbing && w.a.grabbing.t === 10 ? { t: 1 } : {}); ok('throw break in time', got(w, 'tech') === 1 && !hurt(w)); w = run('kaito', 90, t => t === 5 ? { t: 1 } : {}, (t, w) => w.a.grabbing && w.a.grabbing.t === 20 ? { t: 1 } : {}); ok('throw break too late', !got(w, 'tech') && hurt(w) === 1);
    for (const [id, k] of [['bruno', 'f'], ['morvane', 'b']]) { w = run(id, 90, t => t === 5 ? easy(k) : {}, (t, w) => ({ b: 1, t: w.a.grabbing && w.a.grabbing.t === 8 ? 1 : 0 })); ok('a command grab beats a block and cannot be broken ' + id, !got(w, 'tech') && hurt(w) === 1); } }
  for (const id of EVERYONE) for (const c of [CHARS[id].combos[0], CHARS[id].lifts[0]]) { let st = 0, again = 0, best = 0; for (const wait of [0, 1, 2, 3]) { st = again = 0; const L = c.toks.length, w = string(id, c.toks, { after: (t, w) => { if (!got(w, 'restand')) return w.a.combo >= L ? { t: t % 8 === 0 ? 1 : 0 } : {}; if (w.b.state === 'hit' && w.b.y === 0) st = 1; return st && w.a.free && w.b.state === 'hit' && again++ === wait ? { 1: 1 } : {}; }, setup: w => { w.opt = {}; w.a.meter = 60; }, n: 170 }); if (got(w, 'restand') === 1 && w.max >= L + 2) best = 1; } ok(`combo throw goes on ${id} ${c.seq}`, best); }
  // ---------- launchers, air strings, straight jump punch ----------
  for (const id of EVERYONE) for (const c of CHARS[id].lifts) { const w = string(id, c.toks, { after: (t, w) => w.a.state === 'attack' && w.a.move.finisher && w.a.landed ? { u: 1 } : w.a.state === 'jump' && w.a.vy > 4 ? { 1: 1 } : w.a.moveName === 'j1' && w.a.landed ? { 3: 1 } : {} }); ok(`launcher then air hits ${id} ${c.seq}`, w.max > c.toks.length, w.max + ' ' + Math.round(w.top)); }
  for (const id of EVERYONE) { let best = 0; for (let z = 16; z < 42; z += 2) { const w = run(id, 75, t => t === 4 ? { u: 1 } : t === z ? { 1: 1 } : {}, undefined, undefined, 110); best = Math.max(best, w.top); } ok('straight-up jump punch launches ' + id, best > 90, Math.round(best)); }
  // ---------- breaker, dash, objects ----------
  { const c = (m, sup) => run('kaito', 95, t => sup ? (t === 3 ? { x: 1 } : {}) : t === 3 || t === 12 ? { 1: 1 } : t === 22 ? { 4: 1 } : {}, (t, w) => w.a.combo >= 2 ? { x: 1 } : {}, w => { w.opt = {}; w.b.meter = m; w.a.meter = 100; }, 160); let w = c(80); ok('combo breaker costs three bars', got(w, 'breaker') === 1 && w.b.meter < 20, Math.round(w.b.meter)); w = c(65); ok('no breaker with two bars', !got(w, 'breaker')); w = c(100, 1); ok('supers cannot be broken', !got(w, 'breaker') && w.max > 3); }
  { let w = run('kaito', 400, t => t === 4 || t === 8 ? { r: 1 } : {}, undefined, undefined, 30); ok('forward dash', got(w, 'dash') === 1 && w.a.x > 770); w = run('kaito', 400, t => t === 4 || t === 8 ? { l: 1 } : {}, undefined, undefined, 30); ok('back dash', got(w, 'dash') === 1 && w.a.x < 620); w = run('kaito', 400, t => t > 3 && t < 30 ? { r: 1 } : {}, undefined, undefined, 30); ok('walking is not a dash', !got(w, 'dash')); }
  { let w = run('kaito', 300, t => t === 4 ? { o: 1 } : {}, undefined, w => { w.a.meter = 30; w.a.x = 440; w.b.x = 740; }); ok('throw an object', got(w, 'smash') === 1 && hurt(w) === 1); w = run('kaito', 300, t => t === 4 ? { o: 1 } : {}, undefined, w => { w.opt = {}; w.a.x = 440; w.b.x = 740; w.a.meter = 20; }, 60); ok('objects need one bar', got(w, 'poor') === 1); w = run('kaito', 90, t => t === 4 ? { o: 1 } : {}, undefined, w => { w.a.meter = 30; w.a.x = 90; w.b.x = 190; }, 80); ok('leap out of the corner', got(w, 'vault') === 1 && w.a.x > w.b.x + 60); }
  // ---------- specials with their own rules ----------
  { let w = run('nyx', 300, t => t === 4 ? easy('f') : {}); ok('Shadow Step appears behind', got(w, 'warp') === 1 && hurt(w) >= 1 && w.a.x > 950); w = run('rivet', 330, t => t === 4 ? easy('n') : {}, undefined, undefined, 45); ok('Grapple Hook pulls', hurt(w) === 1 && w.b.x - w.a.x < 150);
    w = run('kaito', 330, t => t === 4 ? easy('b') : {}, undefined, undefined, 70); ok('Undertow pulls', hurt(w) === 1 && w.b.x - w.a.x < 200, w.b.x - w.a.x); w = run('zara', 95, t => t === 4 ? easy('b') : {}, () => ({ b: 1 }), undefined, 60); ok('Stage Slide goes through', w.a.x > w.b.x);
    for (const [id, k] of [['volt', 'b'], ['ren', 'u']]) { w = run(id, 400, t => t === 4 ? easy(k) : {}, t => ({ l: t > 60 ? 1 : 0 }), undefined, 170); ok('a trap waits and then hits ' + id, got(w, 'trap') === 1 && hurt(w) === 1); w = run(id, 400, t => t === 4 ? easy(k) : {}, undefined, undefined, 520); ok('a trap goes away ' + id, !w.strikes.length && !w.a.trapSet); }
    w = run('rivet', 300, t => t === 4 ? easy('b') : {}, undefined, undefined, 50); const w2 = w; ok('Steel Plating is on', w2.a.has('armor')); w.a.x = 700; w.b.x = 795; w.a.hp = 900; w.events = []; w.b.start({ name: '1' }, w); for (let t = 0; t < 25; t++) w.step(NO_INPUT, NO_INPUT); ok('armour does not stop you', w.events.some(e => e.type === 'armor') && w.a.state !== 'hit' && w.a.hp < w.a.c.hp + 1);
    w = run('goh', 95, t => t === 4 ? easy('d') : {}, t => t === 8 ? { 3: 1 } : {}); ok('Still Water turns an attack around', got(w, 'parry') === 1 && hurt(w) && !hurtA(w)); w = run('goh', 300, t => t === 4 ? easy('b') : {}, undefined, w => { w.opt = {}; w.a.hp = 500; }, 90); ok('Tea Break heals', w.a.hp > 560 && w.a.hp < 590, w.a.hp); w = run('goh', 300, t => t === 40 ? easy('u') : {}, t => t === 4 ? easy('n') : {}, undefined, 140); let sent = 0; for (let z = 24; z < 60 && !sent; z += 3) { w = run('goh', 300, t => t === z ? easy('u') : {}, t => t === 4 ? easy('n') : {}, undefined, 140); sent = hurt(w) && !hurtA(w); } ok('Temple Bell sends a shot back', sent);
    const dmg = b => { const w = run('bruno', 300, t => b && t === 4 ? easy('b') : {}, undefined, undefined, 45); w.a.x = 700; w.b.x = 795; w.events = []; w.a.start({ name: '1' }, w); for (let t = 0; t < 25; t++) w.step(NO_INPUT, NO_INPUT); return (w.events.find(e => e.type === 'hit') || {}).power; }; ok('Play to the Crowd hits harder', dmg(1) > dmg(0), dmg(0) + ' ' + dmg(1));
    w = run('bruno', 260, t => t === 4 ? easy('n') : {}, t => t === 16 ? { 2: 1 } : {}, undefined, 60); }
  // ---------- no endless combos ----------
  { let worst = 0, how = '', hits = 0; for (const id of EVERYONE) for (let n = 0; n < 160; n++) { const w = new World(id, 'kaito', {}), rich = n % 3 === 0; w.phase = 'fight'; w.a.x = n % 2 ? 700 : 1250; w.b.x = w.a.x + 95; let cur = 0; const C = CHARS[id].combos, pick = () => C[Math.floor(Math.random() * C.length)].toks; let q = pick(), i = 0;
    for (let t = 0; t < 800; t++) { w.a.meter = rich ? 30 : 0; w.b.meter = 0; w.b.hp = Math.max(w.b.hp, 600); let o = {}; const r = Math.random(), f = w.a.free || w.a.state === 'attack' && w.a.landed, d = w.b.x > w.a.x ? 'r' : 'l';
      if (f && t % 2 === 0) { if (w.a.free) { i = 0; q = pick(); } if (r < 0.7) o = tokIn(q[i++ % q.length]); else if (r < 0.78 && rich) o = { t: 1 }; else if (r < 0.9) o = { ...easy(SLOTS[Math.floor(Math.random() * 5)]), a: rich ? 1 : 0 }; else o = { u: 1 }; } else if (w.a.state === 'jump') o = { [1 + Math.floor(r * 4)]: 1 }; else if (Math.abs(w.b.x - w.a.x) > 120) o = { [d]: t % 3 ? 1 : 0 };
      w.step({ ...NO_INPUT, ...o }, NO_INPUT); w.events = []; if (w.a.combo > hits) { hits = w.a.combo; how = id; } if (w.b.reeling) { cur++; worst = Math.max(worst, cur); } else cur = 0; } }
    ok('no endless combos', hits <= 20 && worst < 480, `longest ${hits} hits by ${how}, ${worst} frames`); }
  console.log(bad ? bad + ' RULES FAILED' : 'all ' + good + ' rules ok');
}
function matches() { // the computer plays itself: every fight must end and no number may break
  const win = {}; let n = 0;
  for (const l of ['normal', 'expert']) for (const a of EVERYONE) for (const b of EVERYONE) for (let k = 0; k < 3; k++) { const w = new World(a, b), x = new AI(l), y = new AI(l); let t = 0; while (w.phase !== 'match' && t++ < 60000) { w.step(x.think(w.a, w.b, w), y.think(w.b, w.a, w)); w.events = []; for (const f of w.f) if (!isFinite(f.x + f.y + f.hp)) throw Error('nan ' + a + b); } if (t >= 60000) { console.log('STUCK', a, b, w.a.state, w.b.state); process.exitCode = 1; } n++; }
  console.log(n + ' computer matches finished');
}
if (ARGS.includes('rules')) rules(); if (ARGS.includes('matches')) matches(); if (bad) process.exitCode = 1;
