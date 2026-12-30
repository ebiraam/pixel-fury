// Characters, moves and combos. Change numbers here to rebalance the game.
//
// A pose is 10 angles in degrees:
//   [torso, head, nearUpperArm, nearForearm, farUpperArm, farForearm, nearThigh, nearShin, farThigh, farShin]
// Limbs: 0 = straight down, 90 = forward, -90 = backward, 180 = up. Torso/head: positive = leaning forward.
//
// Move times are frames (60 per second). box = [near, far, bottom, top], measured from the feet.
// level: 'high' any block, and a crouching fighter ducks under it. 'mid' any block, cannot be ducked.
//        'low' must be blocked crouching. 'overhead' must be blocked standing.
// launch: throws the opponent up and recovers early on hit, so the combo can go on. Launchers and grounded overheads are only
//         found inside combos, and each fighter has their own.
// amp: the extra attack when Special is pressed again. It costs one part of the power bar. Its effect is one of
//      launch (combo goes on), hard (more damage), swap (throws them behind you), stun, drain (takes power).
// Special moves always leave the attacker open after a block: see "guarded" in sim.js.

const POSES = {
  hitHigh: [-26, -34, 20, 50, -30, 10, 24, -6, -22, -40],
  hitLow: [38, 45, 40, 80, 20, 70, 38, -16, -14, -44],
  blockHigh: [-6, 4, 62, 158, 48, 150, 30, -8, -24, -44],
  blockLow: [10, 14, 66, 160, 55, 150, 86, -28, 34, -62],
  crouch: [18, 10, 40, 128, 20, 122, 88, -30, 30, -66],
  jumpUp: [12, 6, 50, 120, 10, 100, 70, -20, 10, -60],
  jumpDown: [6, 10, 70, 110, -40, 10, 40, -10, -10, -50],
  land: [24, 14, 30, 90, -10, 70, 70, -26, 16, -58],
  fall: [-68, -70, -20, 10, -120, -100, 70, 40, 50, 20],
  lie: [-88, -90, -70, -88, -110, -92, 88, 84, 80, 89],
  getup: [34, 26, 30, 40, -10, 20, 96, -20, 20, -80],
  hold: [6, 4, 120, 150, 110, 146, 34, -12, -26, -40],
  lift: [-10, -8, 172, 184, 160, 180, 26, -12, -26, -36],
  win1: [-4, -8, 160, 176, -30, 60, 14, 0, -14, -6],
  win2: [0, -6, -40, 60, -30, 70, 14, 0, -14, -6],
};

const W = { // wind-up poses shared by several moves
  jab: [2, 6, 10, 120, 40, 130, 32, -8, -22, -46], cross: [-4, 6, 60, 130, -50, 60, 32, -8, -22, -46],
  leg: [-6, 6, 50, 120, 10, 110, 14, -8, 60, -40], coil: [30, 20, -20, 60, 40, 110, 70, -40, 10, -66],
  low: [10, 10, 20, 100, 0, 100, 70, -60, 34, -66], over: [-18, -14, 170, 200, 160, 195, 30, -10, -30, -44],
};
const mv = (startup, active, recovery, dmg, stun, push, box, wind, hit, more) => ({
  startup, active, recovery, dmg, stun, push, box, wind, hit, level: 'mid', block: Math.max(11, Math.round(stun * 0.7)), stop: Math.round(4 + dmg / 16), lunge: 0, ...more,
});

// ---------- moves everybody has ----------
const BASE = {
  punch: mv(5, 3, 9, 46, 19, 4.5, [0, 114, 125, 185], W.jab, [20, 10, 92, 90, -20, 80, 40, -10, -32, -44], { lunge: 3, level: 'high' }),
  punch2: mv(5, 3, 10, 46, 20, 4.5, [0, 122, 120, 185], W.cross, [26, 12, 10, 100, 94, 92, 46, -10, -40, -40], { lunge: 6, level: 'high' }),
  kick: mv(8, 4, 15, 74, 24, 6, [0, 138, 90, 190], W.leg, [-32, -6, 30, 100, -40, -20, 4, -6, 108, 108], { lunge: 5 }),
  kick2: mv(8, 4, 16, 66, 24, 5, [0, 140, 70, 170], [-4, 6, 50, 120, 10, 110, 80, -40, -10, -24], [-28, -4, 10, 90, -30, 30, 92, 92, -6, -12], { lunge: 7 }),
  cpunch: mv(5, 3, 8, 40, 18, 4, [0, 112, 60, 125], [14, 10, 10, 120, 20, 122, 88, -30, 30, -66], [30, 14, 90, 88, 0, 100, 88, -30, 26, -68], { lunge: 4 }),
  ckick: mv(6, 3, 11, 44, 19, 4, [0, 124, 0, 60], W.low, [0, 8, 20, 90, -30, 20, 78, 78, 40, -70], { level: 'low', lunge: 4 }),
  apunch: mv(4, 8, 10, 58, 20, 5, [-10, 100, 40, 150], [10, 10, 100, 170, 10, 100, 70, -20, 10, -60], [34, 24, 60, 56, -30, 60, 60, -30, 0, -70], { level: 'overhead', air: 1 }),
  akick: mv(5, 10, 10, 78, 23, 6, [-10, 122, -10, 100], [0, 10, 40, 120, 0, 100, 90, -30, 10, -60], [-18, 8, 20, 90, -50, -10, 62, 60, 50, -50], { level: 'overhead', air: 1 }),
  throw: mv(4, 3, 26, 125, 0, 0, [0, 0, 0, 0], POSES.hold, [14, 6, 88, 96, 80, 92, 44, -10, -30, -46], { grab: 122 }),
  npunch: mv(5, 8, 12, 62, 0, 3, [-10, 104, 30, 175], [10, 10, 60, 150, 10, 100, 70, -20, 10, -60], [-6, -8, 150, 158, -40, 40, 60, -30, 0, -70], { level: 'overhead', air: 1, launch: 1, vy: 16.5, knock: 1 }), // jumping straight up
  cthrow: mv(1, 1, 6, 36, 34, 1.5, null, POSES.hold, [-6, 6, 88, 96, 80, 92, -8, -20, 100, -20], { restand: 1 }), // in a combo, for one part of the power bar: stands them up again
  toss: mv(14, 3, 17, 125, 0, 10, null, W.over, [34, 20, 96, 90, 90, 88, 60, -8, -40, -46], { shot: { kind: 'object', speed: 13, y: 112, r: 36, hits: 1 }, toss: 1, vy: 13, knock: 1 }),
};

// ---------- combo finishers ----------
const FINISH = {
  straight: mv(9, 4, 20, 84, 0, 12, [0, 140, 90, 180], [-10, 4, -50, 60, 50, 120, 30, -10, -14, -50], [30, 12, 94, 90, -50, 20, 56, -6, -50, -46], { lunge: 10, vy: 8, knock: 1 }),
  roundhouse: mv(9, 5, 20, 88, 0, 11, [0, 146, 90, 210], W.leg, [-34, -8, 20, 90, -50, -20, 2, -6, 122, 118], { lunge: 9, vy: 10, knock: 1 }),
  upper: mv(7, 5, 18, 72, 0, 2.5, [0, 118, 70, 250], W.coil, [-14, -20, 168, 176, -30, 40, 30, -10, -20, -30], { lunge: 11, vy: 17, launch: 1, knock: 1 }),
  hammer: mv(11, 4, 20, 96, 0, 6, [0, 132, 40, 210], W.over, [48, 30, 50, 40, 40, 36, 60, -10, -30, -50], { lunge: 9, vy: 11, knock: 1, level: 'overhead' }),
  lariat: mv(10, 7, 20, 98, 0, 13, [-40, 132, 110, 210], [-12, 0, -80, -70, 60, 120, 34, -8, -20, -46], [24, 6, 96, 88, -96, -80, 60, -8, -50, -48], { lunge: 11, vy: 9, knock: 1 }),
  axe: mv(11, 5, 18, 90, 0, 7, [0, 138, 40, 210], [-20, 0, 40, 110, 10, 100, 152, 150, -4, -12], [10, 10, 40, 110, 0, 90, 74, 60, -20, -44], { lunge: 9, vy: 10, knock: 1, level: 'overhead' }),
  flip: mv(7, 6, 20, 74, 0, 2.5, [0, 130, 50, 250], W.coil, [-60, -40, -60, -20, -80, -40, 152, 142, 40, -10], { lunge: 11, vy: 17, launch: 1, knock: 1 }),
  sweep: mv(8, 4, 20, 76, 0, 5, [0, 148, 0, 60], W.low, [-14, 4, 10, 60, -50, -20, 82, 84, 40, -70], { lunge: 8, vy: 8, knock: 1, level: 'low' }),
  knee: mv(7, 5, 18, 72, 0, 3, [0, 108, 60, 200], W.leg, [-6, 6, 60, 120, 20, 110, -8, -20, 112, -20], { lunge: 13, vy: 16, launch: 1, knock: 1 }),
  headbutt: mv(9, 4, 20, 92, 0, 10, [0, 122, 100, 210], [-26, -24, -30, 40, -40, 20, 30, -8, -20, -46], [46, 56, -30, 20, -50, 0, 60, -10, -46, -48], { lunge: 12, vy: 9, knock: 1 }),
  palm: mv(8, 4, 20, 84, 0, 13, [0, 136, 80, 190], [-14, 4, -40, 30, -60, 10, 46, -4, -10, -50], [28, 10, 88, 92, 80, 96, 52, -8, -44, -42], { lunge: 11, vy: 8, knock: 1 }),
  elbow: mv(8, 4, 20, 82, 0, 9, [0, 120, 70, 190], [-10, 0, 60, 150, 20, 110, 30, -10, -20, -50], [30, 14, 84, 170, -40, 40, 64, -4, -50, -48], { lunge: 14, vy: 9, knock: 1 }),
};

// Every fighter has their own launcher and their own overhead. They only come out inside combos.
const own = (from, hit, more) => ({ ...FINISH[from], hit, ...more });
Object.assign(FINISH, {
  crest: own('upper', [-10, -16, 142, 166, 118, 150, 36, -8, -24, -34], { vy: 17.5 }), tideaxe: own('axe', [8, 8, 60, 120, -20, 80, 76, 62, -24, -46], { dmg: 88 }), // Kaito
  sunflip: own('flip', [-66, -44, -70, -30, -90, -50, 158, 148, 60, 10], { vy: 17.5, dmg: 70 }), sunheel: own('axe', [22, 12, -30, 40, -70, -20, 70, 58, -30, -50], { startup: 10, dmg: 84 }), // Zara
  hoist: own('upper', [-24, -26, 166, 178, 160, 176, 42, -12, -32, -40], { startup: 9, dmg: 84, vy: 18, box: [0, 126, 60, 260] }), hammer2: own('hammer', [54, 34, 56, 44, 52, 42, 66, -10, -34, -54], { startup: 12, dmg: 102, box: [0, 138, 30, 215] }), // Bruno
  arckick: own('knee', [-38, -10, 30, 90, -60, -20, 0, -8, 142, 138], { box: [0, 122, 60, 230] }), shockdrop: own('hammer', [42, 28, 74, 52, 20, 90, 70, -4, -44, -50], { lunge: 12, dmg: 90 }), // Volt
  fangrise: own('flip', [-18, -20, 160, 176, 148, 170, 70, -30, -10, -34], { startup: 6, dmg: 68, vy: 16.5 }), duskdrop: own('hammer', [44, 30, 60, 130, 56, 126, 80, -30, -20, -60], { startup: 10, dmg: 86, lunge: 13 }), // Nyx
  flareup: own('upper', [-8, -14, 152, 170, 64, 100, 24, -6, -22, -34], { vy: 17, box: [0, 122, 50, 265] }), scorch: own('hammer', [34, 18, 64, 56, 58, 50, 60, -4, -46, -44], { dmg: 94, lunge: 11 }), // Ember
  jack: own('upper', [-6, -10, 172, 178, 20, 110, 52, -20, -20, -42], { startup: 9, dmg: 84, vy: 18.5 }), stomp: own('axe', [16, 10, 30, 90, -10, 80, 66, 40, -14, -40], { dmg: 98, box: [0, 134, 20, 200] }), // Rivet
  crane: own('knee', [-2, 4, 130, 100, -120, -90, -6, -16, 118, -10], { vy: 16.5 }), gavel: own('hammer', [36, 20, 72, 58, -50, 30, 64, -16, -30, -54], { dmg: 94 }), // Goh
  skycut: own('upper', [-16, -18, 158, 168, -40, 30, 40, -10, -26, -34], { startup: 8, dmg: 74, vy: 17, box: [0, 156, 40, 280] }), cleave: own('hammer', [40, 24, 64, 60, 50, 60, 66, -8, -44, -50], { dmg: 94, box: [0, 164, 20, 220] }), // Ren
  slash: own('straight', [30, 12, 100, 92, -70, 10, 60, -6, -50, -48], { dmg: 84, box: [0, 172, 80, 185] }), shear: own('sweep', [44, 20, 52, 66, -40, 40, 88, -26, 10, -70], { dmg: 74, box: [0, 168, 0, 70] }),
  skykick: own('knee', [-42, -12, 30, 90, -60, -20, 2, -6, 150, 146], { startup: 6, dmg: 66, vy: 17, box: [0, 122, 60, 250] }), crescent: own('axe', [4, 6, 60, 120, -30, 60, 80, 66, -10, -36], { startup: 10, dmg: 82, lunge: 12 }), // Sora
  spinheel: own('roundhouse', [-24, -30, -30, 50, 40, 110, -6, -10, 104, 102], { startup: 8, dmg: 80, lunge: 13 }),
  hellclaw: own('upper', [-12, -18, 160, 150, -50, 30, 46, -10, -30, -40], { dmg: 76, vy: 17.5 }), fang: own('hammer', [50, 44, 70, 40, 66, 36, 70, -10, -36, -56], { startup: 10, dmg: 90, lunge: 12 }), // Kaen
});

// ---------- hits in the middle of a combo ----------
const LINK = {
  gut: mv(6, 3, 12, 48, 21, 3.5, [0, 122, 60, 165], [6, 8, -10, 70, 50, 126, 44, -14, -24, -50], [38, 14, 72, 86, -20, 96, 60, -14, -42, -44], { lunge: 8 }),
  knee: mv(7, 4, 12, 50, 22, 3, [0, 114, 50, 180], W.leg, [-6, 6, 60, 120, 20, 110, -8, -20, 108, -20], { lunge: 11 }),
  scoop: mv(7, 3, 13, 42, 22, 3.5, [0, 126, 0, 70], [30, 14, -20, 40, 30, 110, 80, -34, 10, -66], [50, 20, 46, 50, -20, 90, 84, -26, 0, -70], { lunge: 9, level: 'low' }),
  shin: mv(7, 3, 13, 42, 22, 3.5, [0, 138, 0, 75], [-2, 6, 40, 120, 10, 110, 60, -30, -10, -30], [-12, 0, 20, 90, -30, 40, 50, 48, -6, -14], { lunge: 9, level: 'low' }),
  chop: mv(12, 3, 13, 54, 25, 3.5, [0, 130, 50, 205], W.over, [34, 20, 76, 62, -30, 70, 52, -10, -34, -46], { lunge: 10, level: 'overhead' }),
  heel: mv(12, 3, 13, 54, 25, 3.5, [0, 134, 50, 200], [-16, 0, 40, 110, 10, 100, 142, 142, -4, -12], [8, 8, 40, 110, 0, 90, 76, 62, -16, -40], { lunge: 10, level: 'overhead' }),
  cut: mv(7, 3, 12, 50, 22, 3.5, [0, 158, 60, 185], [-8, 4, 150, 190, -20, 80, 36, -10, -20, -48], [26, 10, 80, 84, -50, 40, 54, -8, -44, -46], { lunge: 8 }),
  shave: mv(8, 3, 13, 44, 22, 3.5, [0, 156, 0, 72], [16, 10, -30, 20, 30, 110, 84, -30, 14, -66], [40, 18, 54, 62, -30, 80, 86, -26, 6, -70], { lunge: 8, level: 'low' }),
  snap: mv(6, 3, 11, 46, 21, 3, [0, 136, 80, 190], W.leg, [-30, -6, 30, 100, -40, -10, 98, 98, -8, -14], { lunge: 11 }),
  claw: mv(7, 3, 12, 50, 22, 3.5, [0, 126, 60, 185], [-10, 4, -60, 20, 60, 130, 36, -10, -20, -50], [34, 14, 78, 100, -60, 10, 62, -10, -42, -46], { lunge: 11 }),
};
// The normal move a button gives at this point of a combo
const stepName = (chain, tok) => { const second = (chain.match(new RegExp(tok, 'g')) || []).length % 2 === 1; return { p: second ? 'punch2' : 'punch', k: second || chain.slice(-1) === 'k' ? 'kick2' : 'kick', P: 'cpunch', K: 'ckick' }[tok]; };

const make = (over = {}) => { const m = {}; for (const k in BASE) m[k] = { ...BASE[k], ...over[k] }; m.throwB = { ...m.throw, back: 1 }; return m; };
// 'buttons:NAME:second hit.third hit' where the last one is a finisher and - means the normal punch or kick
const combos = (scale, ...list) => list.map(s => { const [seq, name, h] = s.split(':'), hits = h.split('.'), f = hits.pop(), b = FINISH[f]; return { seq, name, hits, move: { ...b, dmg: Math.round(b.dmg * scale), finisher: name } }; });
const TAG = { launch: 'LAUNCHES', hard: 'MORE DAMAGE', swap: 'SWITCHES SIDES', stun: 'STUNS', drain: 'DRAINS POWER' };
const EFFECT = { launch: { launch: 1, vy: 17 }, hard: { vy: 9, push: 12 }, swap: { swap: 1, vy: 13 }, stun: { knock: 0, stun: 46, push: 2 }, drain: { drain: 30, vy: 9, push: 10 } };
const amp = (name, effect, startup, active, recovery, dmg, box, wind, hit, more) => ({ name, effect, ...mv(startup, active, recovery, dmg, 0, 2.5, box, wind, hit), special: 1, amped: 1, knock: 1, lunge: 12, ...EFFECT[effect], ...more });
const UP = [-14, -20, 168, 176, -30, 40, 30, -10, -20, -30], HIGHKICK = [-34, -8, 20, 90, -50, -20, 2, -6, 134, 130], FLIP = [-60, -40, -60, -20, -80, -40, 152, 142, 40, -10], PALM = [28, 10, 88, 92, 80, 96, 52, -8, -44, -42], WIDE = [-10, 160, 20, 270];
const RISE = [-14, -20, 170, 178, -30, 40, 74, -20, -10, -30];

const THROW_W = [-14, 4, -40, 30, -60, 10, 46, -4, -10, -50];

// seq letters: p = punch, k = kick, P = crouch punch, K = crouch kick
// ai: which special the computer uses from far, middle and close range, on a launched opponent (air) and on a jumping one (up)
const CHARS = {
  kaito: {
    name: 'KAITO', style: 'BALANCED', from: 'HARBOR DOJO', stage: 'harbor', head: 'kaito', ui: '#35b6c0',
    hp: 970, walk: 4.5, back: 3.7, jumpV: 18.6, jumpX: 6.4, gravity: 0.92,
    build: { s: 1 },
    idle: [10, 6, 48, 128, 12, 118, 32, -8, -22, -46], quote: 'THE SEA NEVER STOPS.', win: 'win2',
    combos: combos(0.9, 'ppp:THREE WAVES:gut.straight', 'ppk:ROLLING TIDE:gut.tideaxe', 'pkp:UNDERTOW:shin.crest', 'kkk:MONSOON:-.sweep', 'kpk:RIPTIDE:gut.tideaxe', 'Pkp:LOW TIDE:shin.elbow'),
    stats: [3, 3, 3], ai: { far: 's', mid: ['s', 'f'], near: ['f', 'd'], air: 'd', up: 'd' },
    moves: make(),
    specials: {
      s: { name: 'TIDE PALM', ...mv(13, 3, 20, 74, 24, 8, null, [-14, 4, -40, 30, -60, 10, 46, -4, -10, -50], [28, 10, 88, 92, 80, 96, 52, -8, -44, -42], { shot: { kind: 'wave', speed: 9, y: 108, r: 30, hits: 1 } }), amp: amp('TWIN TIDE', 'hard', 7, 3, 20, 92, null, W.coil, PALM, { shot: { kind: 'wave', speed: 14, y: 108, r: 34, hits: 1 } }) },
      f: { name: 'WHIRLPOOL KICK', ...mv(9, 32, 14, 40, 22, 4, [-40, 122, 70, 190], W.leg, [4, 6, 60, 110, -60, -90, 4, -30, 94, 92], { spin: 5.2, hits: 3, every: 10, vy: 9, knock: 1 }), amp: amp('RIPTIDE KICK', 'swap', 5, 6, 14, 70, WIDE, W.leg, HIGHKICK) },
      d: { name: 'RISING CREST', ...mv(4, 18, 6, 98, 0, 3, [-10, 98, 60, 250], W.coil, RISE, { rise: 17, inv: 8, vy: 13, knock: 1, landRec: 18 }), amp: amp('SECOND CREST', 'launch', 3, 15, 6, 60, [-30, 120, 20, 270], W.coil, RISE, { rise: 13, vy: 16, landRec: 6 }) },
    },
    super: { name: 'GREAT TSUNAMI', ...mv(12, 4, 34, 47, 30, 3, null, [-14, 4, -40, 30, -60, 10, 46, -4, -10, -50], [30, 10, 88, 92, 80, 96, 56, -8, -50, -42], { shot: { kind: 'tsunami', speed: 8, y: 100, r: 56, hits: 6 }, vy: 15 }) },
  },
  zara: {
    name: 'ZARA', style: 'FAST KICKS', from: 'CARNIVAL STREET', stage: 'carnival', head: 'zara', ui: '#ffdc4c',
    hp: 1010, walk: 5.4, back: 4.4, jumpV: 19.2, jumpX: 7.2, gravity: 0.94,
    build: { s: 0.96 },
    idle: [16, 0, 70, 130, -30, 40, 44, -16, -26, -50], quote: 'KEEP UP WITH THE MUSIC!', win: 'win1',
    combos: combos(0.92, 'kkkk:SAMBA STORM:-.heel.roundhouse', 'ppk:SUN SPIN:-.sunheel', 'pkk:HIGH NOTE:shin.sunflip', 'kkK:LAST DANCE:-.sweep', 'Pkk:FLOOR SHOW:shin.sunheel', 'KKk:DRUM ROLL:-.sunflip'),
    stats: [2, 5, 2], ai: { far: '', mid: ['f'], near: ['s', 'f'], air: 'd', up: 'd' },
    moves: make({ kick: { startup: 7, dmg: 70 }, kick2: { startup: 6, dmg: 62 }, punch: { startup: 4, dmg: 40 }, punch2: { startup: 4, dmg: 40 } }),
    specials: {
      s: { name: 'CYCLONE HEELS', ...mv(8, 36, 13, 32, 22, 3.5, [-50, 128, 60, 200], W.leg, [4, 6, 60, 110, -60, -90, 4, -30, 96, 94], { spin: 6, hits: 4, every: 9, vy: 10, knock: 1 }), amp: amp('FINAL SPIN', 'launch', 5, 6, 14, 50, WIDE, W.leg, HIGHKICK) },
      f: { name: 'COMET WHEEL', ...mv(12, 14, 15, 94, 0, 9, [-20, 112, 20, 200], W.coil, [160, 150, 160, 170, 200, 190, 220, 215, 130, 135], { dash: 11, level: 'overhead', vy: 10, knock: 1 }), amp: amp('COMET TAIL', 'swap', 5, 6, 14, 70, WIDE, W.coil, FLIP) },
      d: { name: 'SUN FLIP', ...mv(4, 17, 6, 108, 0, 3, [-20, 108, 40, 250], W.coil, [-50, -40, -60, -20, -80, -40, 152, 142, 40, -10], { rise: 17, inv: 7, vy: 13, knock: 1, landRec: 16 }), amp: amp('DOUBLE SUN', 'hard', 3, 15, 6, 96, [-30, 120, 20, 270], W.coil, FLIP, { rise: 13, vy: 10, landRec: 10 }) },
    },
    super: { name: 'CARNIVAL FINALE', ...mv(8, 18, 26, 30, 40, 0, [0, 110, 40, 185], W.coil, [-28, -4, 10, 90, -30, 30, 96, 94, -6, -12], { hold: 1, dash: 17, flurry: { hits: 9, every: 5, dmg: 18, finish: 80 } }) },
  },
  bruno: {
    name: 'BRUNO', style: 'POWER GRABS', from: 'TITAN ARENA', stage: 'arena', head: 'bruno', ui: '#f4564a',
    hp: 1080, walk: 3.8, back: 3, jumpV: 18.2, jumpX: 5.4, gravity: 0.95,
    build: { s: 1.1 },
    idle: [16, 4, 40, 104, 10, 96, 40, -10, -30, -48], quote: 'THE CROWD WANTS MORE!', win: 'win1',
    combos: combos(1.02, 'ppp:BELL RINGER:gut.hammer2', 'ppk:BOOT SHOW:gut.sweep', 'pkp:BIG SWING:knee.lariat', 'kpp:SKULL CRUSH:chop.headbutt', 'PPp:SKY LIFT:scoop.hoist', 'kk:TREE FELLER:sweep'),
    stats: [5, 1, 5], ai: { far: '', mid: ['s', 'd'], near: ['f'], air: 's', up: '' },
    moves: make({ punch: { startup: 5, dmg: 48, box: [0, 124, 125, 195] }, punch2: { startup: 5, dmg: 50, box: [0, 130, 120, 200] }, kick: { startup: 9, dmg: 82 }, kick2: { startup: 8, dmg: 72 }, cpunch: { dmg: 48 }, throw: { dmg: 135, grab: 130 } }),
    specials: {
      s: { name: 'BULL RUSH', ...mv(11, 16, 16, 118, 0, 11, [0, 112, 60, 190], [-16, 0, 50, 100, -100, -20, 60, -10, -10, -56], [50, 30, -30, 60, 60, 130, 76, 0, -56, -52], { dash: 12.5, breaks: 1, vy: 11, knock: 1 }), amp: amp('RAGING BULL', 'swap', 5, 6, 14, 78, WIDE, W.coil, [-26, -20, 150, 160, 150, 160, 40, -10, -30, -40]) },
      f: { name: 'TITAN SLAM', ...mv(4, 5, 26, 165, 0, 0, [0, 0, 0, 0], POSES.hold, [14, 6, 88, 96, 80, 92, 44, -10, -30, -46], { grab: 150, slam: 1 }), amp: { name: 'SKY SLAM', effect: 'launch', bounce: 1, dmg: 45, vy: 19 } },
      d: { name: 'GROUND POUND', ...mv(11, 14, 16, 88, 0, 6, [0, 60, 0, 60], W.over, [58, 40, 34, 20, 14, 10, 92, -24, 20, -72], { wave: 17, level: 'low', vy: 12, knock: 1 }), amp: amp('AFTERSHOCK', 'hard', 7, 14, 16, 104, [0, 70, 0, 80], W.over, [58, 40, 34, 20, 14, 10, 92, -24, 20, -72], { wave: 19, lunge: 0 }) },
    },
    super: { name: 'WORLD BREAKER', ...mv(13, 28, 24, 270, 0, 13, [0, 60, 0, 140], W.over, [58, 40, 34, 20, 14, 10, 92, -24, 20, -72], { wave: 23, vy: 17, knock: 1 }) },
  },
  volt: {
    name: 'VOLT', style: 'TRICKY SHOCKS', from: 'POWER STATION', stage: 'station', head: 'volt', ui: '#66e0ff',
    hp: 1085, walk: 4.9, back: 4, jumpV: 18.8, jumpX: 6.6, gravity: 0.93,
    build: { s: 1.02 },
    idle: [4, 4, 66, 140, 40, 134, 26, -4, -26, -40], quote: 'YOU LOOK A LITTLE SHOCKED.', win: 'win2',
    combos: combos(0.95, 'pppp:FOUR AMPS:-.gut.straight', 'ppk:SHORT CIRCUIT:-.arckick', 'pkp:GROUND WIRE:shin.shockdrop', 'kpp:BLACKOUT:gut.shockdrop', 'kpk:POWER SURGE:gut.sweep', 'Kpp:TRIP SWITCH:chop.arckick'),
    stats: [3, 4, 3], ai: { far: 'd', mid: ['f'], near: ['s', 'f'], air: 'f', up: 's' },
    moves: make({ punch: { startup: 4, dmg: 42 }, punch2: { startup: 4, dmg: 42 }, kick: { dmg: 70 } }),
    specials: {
      s: { name: 'STATIC FIELD', ...mv(8, 32, 14, 36, 22, 1.2, [-90, 112, 0, 210], [24, 20, 30, 140, 30, 140, 60, -30, 20, -60], [4, -20, 130, 60, -130, -60, 40, -30, -40, 30], { field: 1, hits: 4, every: 8, vy: 10, knock: 1 }), amp: amp('OVERLOAD', 'drain', 5, 8, 14, 74, [-120, 165, 0, 260], [24, 20, 30, 140, 30, 140, 60, -30, 20, -60], [4, -20, 130, 60, -130, -60, 40, -30, -40, 30], { field: 1 }) },
      f: { name: 'THUNDER DASH', ...mv(10, 9, 18, 98, 0, 10, [0, 112, 70, 190], [10, 6, -60, 40, 50, 120, 60, -10, -10, -56], [40, 14, 94, 92, -60, -20, 70, 0, -56, -52], { dash: 18, vy: 9, knock: 1 }), amp: amp('THUNDER RISE', 'launch', 5, 6, 14, 54, WIDE, W.coil, UP) },
      d: { name: 'LIVE WIRE', ...mv(13, 3, 19, 64, 24, 5, null, W.over, [48, 34, 40, 30, 20, 20, 80, -24, 20, -70], { level: 'low', shot: { kind: 'spark', speed: 6.6, y: 24, r: 26, hits: 1 } }), amp: amp('LIVE CHAIN', 'stun', 7, 3, 13, 52, null, W.over, [48, 34, 40, 30, 20, 20, 80, -24, 20, -70], { shot: { kind: 'spark', speed: 12, y: 34, r: 34, hits: 1 } }) },
    },
    super: { name: 'THUNDERSTORM', ...mv(14, 50, 16, 70, 34, 2, null, [20, 10, 30, 140, 30, 140, 50, -20, 10, -50], [-10, -20, 172, 178, -30, 40, 20, -4, -20, -10], { storm: 4, vy: 15 }) },
  },
  nyx: {
    name: 'NYX', style: 'SHADOW TRICKS', from: 'SHADOW GUILD', stage: 'arena', head: 'nyx', ui: '#a868ff',
    hp: 980, walk: 5.3, back: 4.5, jumpV: 19.4, jumpX: 7.4, gravity: 0.95,
    build: { s: 0.96 },
    idle: [18, 4, 30, 118, 60, 140, 54, -22, -26, -58], quote: 'YOU NEVER SAW ME.', win: 'win2',
    combos: combos(0.92, 'ppk:NIGHTFALL:gut.sweep', 'pkp:MOON CUT:heel.elbow', 'kpk:SHADOW TRAP:scoop.duskdrop', 'kkp:DUSK FANG:-.duskdrop', 'Kpk:ANKLE BITER:gut.fangrise', 'Pk:QUICK KNIFE:duskdrop'),
    stats: [2, 5, 2], ai: { far: 's', mid: ['f', 's'], near: ['f', 'd'], air: 'd', up: 'd' },
    moves: make({ punch: { startup: 4, dmg: 40 }, punch2: { startup: 4, dmg: 42 }, kick: { startup: 7, dmg: 68 } }),
    specials: {
      s: { name: 'KUNAI', ...mv(11, 3, 20, 58, 22, 6, null, W.over, [34, 16, 92, 90, -50, 30, 56, -6, -44, -46], { shot: { kind: 'kunai', speed: 13, y: 118, r: 20, hits: 1 } }), amp: amp('KUNAI RAIN', 'hard', 6, 3, 20, 88, null, W.over, [34, 16, 92, 90, 80, 86, 56, -6, -44, -46], { shot: { kind: 'kunai', speed: 17, y: 112, r: 30, hits: 1 } }) },
      f: { name: 'SHADOW STEP', ...mv(16, 5, 18, 86, 0, 6, [0, 122, 50, 190], [30, 24, 40, 130, 40, 130, 74, -40, 20, -66], FINISH.elbow.hit, { warp: 1, inv: 12, vy: 10, knock: 1 }), amp: amp('MOON RISE', 'launch', 5, 6, 14, 52, WIDE, W.coil, UP) },
      d: { name: 'CRESCENT FLIP', ...mv(4, 17, 6, 90, 0, 3, [-20, 108, 40, 250], W.coil, FLIP, { rise: 17, inv: 7, vy: 13, knock: 1, landRec: 17 }), amp: amp('VANISH DROP', 'swap', 3, 15, 6, 68, [-30, 120, 20, 270], W.coil, FLIP, { rise: 13, landRec: 10 }) },
    },
    super: { name: 'THOUSAND SHADOWS', ...mv(8, 18, 26, 30, 40, 0, [0, 110, 40, 185], W.coil, FINISH.elbow.hit, { hold: 1, dash: 18, flurry: { hits: 11, every: 4, dmg: 15, finish: 78 } }) },
  },
  ember: {
    name: 'EMBER', style: 'FIRE AT RANGE', from: 'CARNIVAL FIRE SHOW', stage: 'carnival', head: 'ember', ui: '#ff7a28',
    hp: 1065, walk: 4.5, back: 4, jumpV: 18.6, jumpX: 6.2, gravity: 0.9,
    build: { s: 0.98 },
    idle: [2, 2, 40, 110, -20, 60, 24, -6, -20, -38], quote: 'CAREFUL. THE STAGE IS STILL HOT.', win: 'win1',
    combos: combos(0.93, 'ppp:HOT HANDS:-.palm', 'ppk:ASHFALL:-.sweep', 'kpp:SLOW BURN:gut.scorch', 'kkp:FLASH POINT:shin.flareup', 'pkk:WILDFIRE:knee.roundhouse', 'PKk:CINDER STEP:shin.scorch'),
    stats: [4, 2, 3], ai: { far: 's', mid: ['f', 's'], near: ['d'], air: 'd', up: 'd' },
    moves: make({ punch: { dmg: 46 }, kick: { dmg: 72 } }),
    specials: {
      s: { name: 'FIREBALL', ...mv(13, 3, 20, 72, 24, 8, null, THROW_W, [26, 8, 92, 90, -60, -10, 50, -8, -44, -42], { shot: { kind: 'fire', speed: 8.5, y: 110, r: 30, hits: 1 } }), amp: amp('TWIN FLAME', 'hard', 7, 3, 20, 90, null, W.coil, PALM, { shot: { kind: 'fire', speed: 14, y: 110, r: 34, hits: 1 } }) },
      f: { name: 'FLAME PILLAR', ...mv(14, 8, 24, 84, 0, 2, null, [20, 20, 20, 60, 20, 60, 50, -30, 10, -50], [-8, -14, 150, 168, 60, 100, 24, -6, -22, -34], { pillar: 460, wait: 14, vy: 13, knock: 1 }), amp: amp('ERUPTION', 'launch', 6, 8, 18, 54, null, [20, 20, 20, 60, 20, 60, 50, -30, 10, -50], [-12, -20, 168, 176, 160, 172, 24, -6, -22, -34], { pillar: 460, wait: 6, lunge: 0 }) },
      d: { name: 'HEAT WHEEL', ...mv(7, 28, 15, 38, 22, 4, [-50, 122, 50, 225], W.leg, [4, 6, 80, 90, -80, -90, 4, -30, 94, 92], { spin: 4.6, hits: 3, every: 9, vy: 10, knock: 1 }), amp: amp('BACKDRAFT', 'swap', 5, 6, 14, 70, WIDE, W.leg, HIGHKICK) },
    },
    super: { name: 'PHOENIX', ...mv(12, 4, 34, 47, 30, 3, null, THROW_W, [30, 10, 88, 92, 80, 96, 56, -8, -50, -42], { shot: { kind: 'phoenix', speed: 8.5, y: 105, r: 56, hits: 6 }, vy: 15 }) },
  },
  rivet: {
    name: 'RIVET', style: 'HOOK AND CRUSH', from: 'REPAIR BAY 9', stage: 'station', head: 'rivet', ui: '#9ed03c',
    hp: 1080, walk: 4.4, back: 3.5, jumpV: 18, jumpX: 5.6, gravity: 0.97,
    build: { s: 1.08 },
    idle: [8, 2, 34, 96, 14, 90, 30, -8, -24, -42], quote: 'REPAIRS COMPLETE. OPPONENT IS NOT.', win: 'win2',
    combos: combos(1.05, 'ppp:ASSEMBLY LINE:chop.lariat', 'pkp:STRESS TEST:knee.stomp', 'kpp:HARD RESET:scoop.jack', 'kk:BOLT CUTTER:stomp', 'Ppk:RIVET GUN:gut.sweep', 'Kp:LOOSE SCREW:headbutt'),
    stats: [4, 2, 4], ai: { far: '', mid: ['s', 'f'], near: ['d', 'f'], air: 'f', up: 'd' },
    moves: make({ punch: { startup: 4, dmg: 50, box: [0, 124, 125, 195] }, punch2: { dmg: 52 }, kick: { startup: 8, dmg: 82 }, throw: { dmg: 132, grab: 126 } }),
    specials: {
      s: { name: 'GRAPPLE HOOK', ...mv(13, 12, 20, 56, 40, 0, [0, 60, 85, 160], THROW_W, [20, 8, 91, 90, -50, 40, 50, -8, -40, -44], { reach: 27, pull: 1 }), amp: amp('REEL OVER', 'swap', 13, 7, 14, 76, WIDE, W.coil, [-30, -24, 172, 184, 160, 180, 30, -10, -26, -36]) },
      f: { name: 'PISTON CHARGE', ...mv(11, 14, 18, 102, 0, 10, [0, 114, 60, 190], [-10, 4, -70, 40, 50, 120, 50, -10, -14, -56], [36, 14, 94, 92, -60, 20, 66, 0, -54, -50], { dash: 12.5, vy: 10, knock: 1 }), amp: amp('OVERPRESSURE', 'hard', 7, 6, 18, 100, WIDE, [-10, 4, -50, 60, 50, 120, 30, -10, -14, -50], [32, 12, 94, 90, 80, 88, 58, -6, -50, -46]) },
      d: { name: 'STEAM BURST', ...mv(6, 14, 18, 96, 0, 8, [-90, 122, 0, 245], [26, 20, 30, 130, 30, 130, 60, -30, 20, -60], [-10, -16, 120, 110, -110, -100, 34, -10, -34, -20], { steam: 1, vy: 12, knock: 1 }), amp: amp('BOILER BLAST', 'launch', 6, 8, 14, 54, [-110, 160, 0, 270], [26, 20, 30, 130, 30, 130, 60, -30, 20, -60], [-14, -20, 150, 160, -150, -160, 34, -10, -34, -20], { steam: 1, lunge: 0 }) },
    },
    super: { name: 'ROCKET STORM', ...mv(14, 50, 16, 70, 34, 2, null, [20, 10, 30, 140, 30, 140, 50, -20, 10, -50], [6, -14, 60, 120, 50, 116, 40, -20, -20, -50], { storm: 4, rocket: 1, vy: 15 }) },
  },
  goh: {
    name: 'MASTER GOH', style: 'PATIENT COUNTERS', from: 'HARBOR TEMPLE', stage: 'harbor', head: 'goh', ui: '#e8b45c',
    hp: 1050, walk: 4.6, back: 4, jumpV: 18.4, jumpX: 6, gravity: 0.92,
    build: { s: 0.97 },
    idle: [4, 2, 40, 112, 14, 98, 44, -20, -20, -54], quote: 'AGAIN. AND THIS TIME, BREATHE.', win: 'win2',
    combos: combos(1.04, 'pppp:FOUR WINDS:gut.chop.palm', 'ppk:HUMBLE BOW:gut.sweep', 'pkk:CRANE LESSON:shin.crane', 'kpk:OLD ROAD:chop.roundhouse', 'kkp:TEA CEREMONY:-.gavel', 'PKp:QUIET RIVER:shin.elbow'),
    stats: [4, 3, 3], ai: { far: '', mid: ['f', 's'], near: ['s', 'f'], air: 's', up: 's' },
    moves: make({ punch: { startup: 4, dmg: 50 }, punch2: { dmg: 50 }, kick: { startup: 7, dmg: 78 }, cpunch: { dmg: 46 } }),
    specials: {
      s: { name: 'IRON PALM', ...mv(9, 4, 18, 84, 26, 6, [0, 152, 70, 200], THROW_W, PALM, { lunge: 13 }), amp: amp('ECHO PALM', 'stun', 7, 4, 14, 52, WIDE, THROW_W, [32, 12, 90, 92, -60, 20, 58, -6, -50, -46]) },
      f: { name: 'ROLLING STONE', ...mv(12, 13, 17, 86, 0, 5, [-10, 112, 0, 90], W.coil, [44, 30, 20, 60, -30, 60, 84, 78, 30, -72], { dash: 10.5, level: 'low', vy: 10, knock: 1 }), amp: amp('TEMPLE TURN', 'swap', 5, 6, 14, 72, WIDE, W.coil, [-26, -20, 150, 160, 150, 160, 40, -10, -30, -40]) },
      d: { name: 'STILL WATER', ...mv(3, 26, 20, 0, 0, 0, null, POSES.blockHigh, [-4, 2, 96, 150, 70, 20, 34, -14, -24, -46]), counter: { name: 'STILL WATER', ...mv(5, 5, 16, 120, 0, 4, [-10, 170, 20, 230], W.coil, PALM, { vy: 12, knock: 1, lunge: 16 }) }, amp: amp('RISING CRANE', 'launch', 5, 6, 14, 54, WIDE, W.leg, FINISH.knee.hit) },
    },
    super: { name: 'HUNDRED HANDS', ...mv(9, 18, 26, 30, 40, 0, [0, 112, 40, 185], W.coil, PALM, { hold: 1, dash: 15, flurry: { hits: 12, every: 4, dmg: 14, finish: 84 } }) },
  },
  ren: {
    name: 'REN', style: 'BLADE AND MIND', from: 'THE EMPTY ROAD', stage: 'harbor', head: 'ren', ui: '#7c8cff',
    hp: 1100, walk: 4.6, back: 3.9, jumpV: 18.4, jumpX: 6, gravity: 0.93,
    build: { s: 1.01 },
    idle: [12, 4, 34, 104, 30, 116, 38, -8, -28, -50], quote: 'THE SWORD ONLY FOLLOWS.', win: 'win2',
    combos: combos(1.05, 'ppp:SILENT EDGE:cut.slash', 'ppk:PARTED CLOUD:cut.sweep', 'pkp:HALF MOON:shin.skycut', 'kpp:FALLING LEAF:cut.cleave', 'Ppp:LOW WIND:shave.cleave', 'kP:GRASS CUTTER:shear'),
    stats: [4, 2, 3], ai: { far: 's', mid: ['f', 's', 'd'], near: ['d'], air: 'd', up: 'd' },
    moves: make({ punch: { startup: 5, dmg: 50, box: [0, 148, 120, 185] }, punch2: { startup: 5, dmg: 52, box: [0, 150, 90, 185], wind: [-8, 4, 130, 190, -20, 80, 36, -10, -20, -48], hit: [24, 10, 84, 88, -50, 40, 50, -8, -42, -44] }, kick: { startup: 7, dmg: 78 }, cpunch: { dmg: 48, box: [0, 146, 50, 125] }, apunch: { box: [-10, 124, 20, 160] }, npunch: { box: [-10, 124, 30, 190] } }),
    specials: {
      s: { name: 'FLYING BLADE', ...mv(14, 3, 20, 70, 24, 7, null, W.over, [30, 14, 96, 94, -60, -10, 54, -8, -44, -44], { shot: { kind: 'blade', speed: 11, y: 112, r: 28, hits: 1 } }), amp: amp('PINNING BLADE', 'stun', 7, 3, 14, 50, null, [-10, 4, 60, 130, 40, 120, 40, -8, -20, -44], PALM, { shot: { kind: 'blade', speed: 16, y: 112, r: 32, hits: 1 } }) },
      f: { name: 'MIND GRIP', ...mv(14, 8, 22, 88, 0, 2, null, [4, 10, 30, 60, 50, 130, 34, -8, -22, -44], [-6, -10, 30, 60, 128, 140, 26, -6, -24, -36], { pillar: 430, wait: 14, kind: 'mind', vy: 14, knock: 1 }), amp: amp('MIND CRUSH', 'hard', 6, 8, 20, 92, null, [-6, -10, 30, 60, 128, 140, 26, -6, -24, -36], [30, 18, 20, 60, 60, 40, 50, -10, -34, -46], { pillar: 470, wait: 6, lunge: 0, kind: 'mind' }) },
      d: { name: 'DRAW CUT', ...mv(9, 8, 18, 108, 0, 8, [0, 158, 50, 190], [28, 14, -50, -20, 60, 120, 74, -30, 0, -64], [32, 12, 100, 92, -70, -20, 70, -2, -54, -52], { dash: 15, vy: 10, knock: 1 }), amp: amp('SKY CUT', 'launch', 5, 6, 14, 54, [-10, 172, 20, 280], W.coil, UP) },
    },
    super: { name: 'RAIN OF SWORDS', ...mv(14, 50, 16, 70, 34, 2, null, [20, 10, 30, 140, 30, 140, 50, -20, 10, -50], [-8, -16, 40, 60, 150, 166, 24, -4, -22, -14], { storm: 4, kind: 'sword', vy: 15 }) },
  },
  sora: {
    name: 'SORA', style: 'RAPID KICKS', from: 'JADE CITY GYM', stage: 'arena', head: 'sora', ui: '#38d890',
    hp: 980, walk: 5.8, back: 5, jumpV: 19.4, jumpX: 7.4, gravity: 0.95,
    build: { s: 0.96 },
    idle: [6, 2, 56, 138, 30, 126, 40, -14, -22, -34], quote: 'BLINK AND YOU MISS THREE.', win: 'win1',
    combos: combos(0.88, 'kkkk:HEEL RAIN:snap.heel.skykick', 'kkK:BROOM STEP:snap.sweep', 'pkk:JADE ARC:snap.crescent', 'ppk:TURNING SWALLOW:-.spinheel', 'kpk:FOOTWORK:gut.skykick', 'Kkk:STREET TO SKY:snap.crescent'),
    stats: [2, 5, 2], ai: { far: '', mid: ['f'], near: ['s', 'f'], air: 'd', up: 'd' },
    moves: make({ punch: { startup: 4, dmg: 38 }, punch2: { startup: 4, dmg: 38 }, kick: { startup: 6, recovery: 13, dmg: 64 }, kick2: { startup: 5, recovery: 13, dmg: 56 }, ckick: { startup: 5 } }),
    specials: {
      s: { name: 'HUNDRED HEELS', ...mv(7, 38, 13, 23, 20, 1.6, [0, 138, 50, 195], W.leg, [-28, -4, 10, 90, -30, 30, 96, 94, -6, -12], { rapid: 1, creep: 1.6, hits: 6, every: 6, vy: 10, knock: 1 }), amp: amp('HEAVEN HEEL', 'launch', 5, 6, 14, 50, WIDE, W.leg, [-42, -12, 30, 90, -60, -20, 2, -6, 150, 146]) },
      f: { name: 'FLASH STEP', ...mv(9, 11, 16, 90, 0, 9, [0, 126, 60, 195], W.coil, [-30, -6, 40, 110, -50, -10, 40, -60, 98, 96], { dash: 16, vy: 9, knock: 1 }), amp: amp('TURNING STEP', 'swap', 5, 6, 14, 68, WIDE, W.leg, FINISH.spinheel.hit) },
      d: { name: 'SWALLOW KICK', ...mv(4, 17, 6, 92, 0, 3, [-20, 108, 40, 255], W.coil, [-36, -14, 30, 80, -60, -30, 150, 146, 30, -40], { rise: 17.5, inv: 7, vy: 13, knock: 1, landRec: 17 }), amp: amp('SECOND SWALLOW', 'hard', 3, 15, 6, 90, [-30, 120, 20, 270], W.coil, HIGHKICK, { rise: 13, vy: 10, landRec: 10 }) },
    },
    super: { name: 'THOUSAND STEPS', ...mv(7, 18, 26, 30, 40, 0, [0, 114, 40, 185], W.coil, [-28, -4, 10, 90, -30, 30, 96, 94, -6, -12], { hold: 1, dash: 18, flurry: { hits: 13, every: 4, dmg: 13, finish: 78 } }) },
  },
  kaen: {
    name: 'KAEN', style: 'FIRE AND ASH', from: 'THE BURNT GATE', stage: 'station', head: 'kaen', ui: '#ff3860',
    hp: 1070, walk: 4.9, back: 4.1, jumpV: 18.8, jumpX: 6.6, gravity: 0.94,
    build: { s: 1.03 },
    idle: [16, 8, 24, 100, 44, 124, 46, -12, -28, -54], quote: 'I LEFT THE FIRE. IT FOLLOWED.', win: 'win1',
    combos: combos(1, 'ppp:BRANDING:claw.hellclaw', 'ppk:CHARCOAL:claw.sweep', 'kpp:HORN DROP:claw.fang', 'pkp:SINGE:shin.elbow', 'kkk:PYRE WALK:-.roundhouse', 'Kpp:CRAWLING HEAT:claw.fang'),
    stats: [3, 4, 3], ai: { far: 's', mid: ['f', 's'], near: ['d', 'f'], air: 'd', up: 'd' },
    moves: make({ punch: { startup: 4, dmg: 44 }, punch2: { startup: 4, dmg: 46 }, kick: { startup: 7, dmg: 74 } }),
    specials: {
      s: { name: 'GROUND FIRE', ...mv(13, 3, 20, 64, 24, 5, null, W.over, [48, 34, 40, 30, 20, 20, 80, -24, 20, -70], { level: 'low', shot: { kind: 'crawl', speed: 7.6, y: 24, r: 28, hits: 1 } }), amp: amp('WILD GROUND', 'hard', 7, 3, 18, 88, null, W.over, [48, 34, 40, 30, 20, 20, 80, -24, 20, -70], { shot: { kind: 'crawl', speed: 13, y: 34, r: 36, hits: 1 } }) },
      f: { name: 'ASH STEP', ...mv(17, 5, 18, 88, 0, 6, [0, 122, 50, 190], [30, 24, 40, 130, 40, 130, 74, -40, 20, -66], [34, 14, 94, 90, -60, 10, 64, -8, -46, -48], { warp: 1, inv: 13, vy: 10, knock: 1 }), amp: amp('OUT OF THE ASH', 'launch', 5, 6, 14, 52, WIDE, W.coil, UP) },
      d: { name: 'FURNACE BREATH', ...mv(10, 26, 16, 32, 22, 2.2, [20, 178, 60, 215], [-22, -26, 20, 60, -10, 40, 30, -10, -20, -46], [22, 6, -40, -10, -60, -30, 50, -12, -34, -46], { breath: 1, hits: 3, every: 8, vy: 10, knock: 1 }), amp: amp('BACKFIRE', 'swap', 5, 6, 14, 70, [-10, 190, 20, 270], W.coil, [-26, -20, 150, 160, 150, 160, 40, -10, -30, -40]) },
    },
    super: { name: 'THE GATE OPENS', ...mv(14, 50, 16, 70, 34, 2, null, [30, 20, 30, 140, 30, 140, 60, -30, 10, -60], [-12, -20, 140, 160, -140, -160, 34, -6, -34, -24], { storm: 4, kind: 'hell', vy: 15 }) },
  },
};
const ROSTER = Object.keys(CHARS);
for (const c of Object.values(CHARS)) {
  c.moves.s = c.specials.s; c.moves.sf = c.specials.f; c.moves.sd = c.specials.d; c.moves.x = c.super;
  for (const k of ['s', 'sf', 'sd']) c.moves[k].special = 1;
  c.moves.x.super = 1;
  const st = c.moves.sd; if (st.counter) st.counter = { ...st.counter, special: 1, amp: st.amp };
  for (const k of ['s', 'sf', 'sd']) if (c.moves[k].shot) c.moves[k].block = c.moves[k].amp.block = 10;
  c.lifts = c.combos.filter(q => q.move.launch); c.links = {}; // what each button does inside this fighter's combos
  for (const q of c.combos) {
    q.levels = [...q.seq].map((tok, i) => {
      const ch = q.seq.slice(0, i + 1), last = i === q.seq.length - 1, h = !last && i ? q.hits[i - 1] : '-'; if (last) return q.move.level;
      if (h !== '-') c.links[ch] = c.links[ch] || { ...LINK[h] }; return (c.links[ch] || c.moves[stepName(ch.slice(0, -1), tok)]).level;
    });
  }
}
