// Characters, moves and combos. Change numbers here to rebalance the game.
//
// A pose is 10 angles in degrees:
//   [torso, head, nearUpperArm, nearForearm, farUpperArm, farForearm, nearThigh, nearShin, farThigh, farShin]
// Limbs: 0 = straight down, 90 = forward, -90 = backward, 180 = up. Torso/head: positive = leaning forward.
//
// Move times are frames (60 per second). box = [near, far, bottom, top], measured from the feet.
// level: 'high' any block, and a crouching fighter ducks under it. 'mid' any block, cannot be ducked.
//        'low' must be blocked crouching. 'overhead' must be blocked standing.
// launch: throws the opponent up and recovers early on hit, so the combo can go on.
// amp: the extra attack when Special is pressed again. It costs one part of the power bar.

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
  launcher: mv(9, 5, 24, 62, 0, 1.6, [-10, 112, 50, 260], W.coil, [-14, -20, 168, 176, -30, 40, 30, -10, -20, -30], { lunge: 9, vy: 18.5, knock: 1, launch: 1 }),
  overhead: mv(19, 4, 15, 72, 27, 5, [0, 134, 30, 210], [-16, 0, 40, 110, 10, 100, 150, 150, -4, -12], [12, 10, 40, 110, 0, 90, 72, 58, -20, -44], { lunge: 8, level: 'overhead' }),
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
};


const make = (over = {}) => { const m = {}; for (const k in BASE) m[k] = { ...BASE[k], ...over[k] }; m.throwB = { ...m.throw, back: 1 }; return m; };
const combos = (scale, ...list) => list.map(s => { const [seq, name, f] = s.split(':'); const b = FINISH[f]; return { seq, name, move: { ...b, dmg: Math.round(b.dmg * scale), finisher: name } }; });
const amp = (name, startup, active, recovery, dmg, box, wind, hit, more) => ({ name, ...mv(startup, active, recovery, dmg, 0, 2.5, box, wind, hit), special: 1, amped: 1, knock: 1, launch: 1, vy: 17, lunge: 12, ...more });
const UP = [-14, -20, 168, 176, -30, 40, 30, -10, -20, -30], HIGHKICK = [-34, -8, 20, 90, -50, -20, 2, -6, 134, 130], FLIP = [-60, -40, -60, -20, -80, -40, 152, 142, 40, -10], PALM = [28, 10, 88, 92, 80, 96, 52, -8, -44, -42], WIDE = [-10, 160, 20, 270];
const RISE = [-14, -20, 170, 178, -30, 40, 74, -20, -10, -30];

// seq letters: p = punch, k = kick, P = crouch punch, K = crouch kick
const CHARS = {
  kaito: {
    name: 'KAITO', style: 'BALANCED', from: 'HARBOR DOJO', stage: 'harbor', head: 'kaito', ui: '#35b6c0',
    hp: 1020, walk: 4.5, back: 3.7, jumpV: 18.6, jumpX: 6.4, gravity: 0.92,
    build: { s: 1 },
    idle: [10, 6, 48, 128, 12, 118, 32, -8, -22, -46], quote: 'THE SEA NEVER STOPS.', win: 'win2',
    combos: combos(0.94, 'ppp:THREE WAVES:straight', 'ppk:ROLLING TIDE:roundhouse', 'pkp:UNDERTOW:upper', 'kkk:MONSOON:axe', 'PPk:RIPTIDE:knee', 'KK:LOW TIDE:sweep'),
    moves: make(),
    specials: {
      s: { name: 'TIDE PALM', ...mv(13, 3, 20, 74, 24, 8, null, [-14, 4, -40, 30, -60, 10, 46, -4, -10, -50], [28, 10, 88, 92, 80, 96, 52, -8, -44, -42], { shot: { kind: 'wave', speed: 9, y: 108, r: 30, hits: 1 } }), amp: amp('TWIN TIDE', 7, 3, 13, 56, null, W.coil, PALM, { shot: { kind: 'wave', speed: 14, y: 108, r: 34, hits: 1 } }) },
      f: { name: 'WHIRLPOOL KICK', ...mv(9, 32, 14, 40, 22, 4, [-40, 122, 70, 190], W.leg, [4, 6, 60, 110, -60, -90, 4, -30, 94, 92], { spin: 5.2, hits: 3, every: 10, vy: 9, knock: 1 }), amp: amp('RIPTIDE KICK', 5, 6, 14, 54, WIDE, W.leg, HIGHKICK) },
      d: { name: 'RISING CREST', ...mv(4, 18, 6, 120, 0, 3, [-10, 98, 60, 250], W.coil, RISE, { rise: 17, inv: 8, vy: 13, knock: 1, landRec: 18 }), amp: amp('SECOND CREST', 3, 15, 6, 60, [-30, 120, 20, 270], W.coil, RISE, { rise: 13, vy: 16, landRec: 6 }) },
    },
    super: { name: 'GREAT TSUNAMI', ...mv(12, 4, 34, 47, 30, 3, null, [-14, 4, -40, 30, -60, 10, 46, -4, -10, -50], [30, 10, 88, 92, 80, 96, 56, -8, -50, -42], { shot: { kind: 'tsunami', speed: 8, y: 100, r: 56, hits: 6 }, vy: 15 }) },
  },
  zara: {
    name: 'ZARA', style: 'FAST KICKS', from: 'CARNIVAL STREET', stage: 'carnival', head: 'zara', ui: '#ffdc4c',
    hp: 1010, walk: 5.4, back: 4.4, jumpV: 19.2, jumpX: 7.2, gravity: 0.94,
    build: { s: 0.96 },
    idle: [16, 0, 70, 130, -30, 40, 44, -16, -26, -50], quote: 'KEEP UP WITH THE MUSIC!', win: 'win1',
    combos: combos(0.92, 'kkk:SAMBA STORM:roundhouse', 'ppk:SUN SPIN:axe', 'pkk:HIGH NOTE:flip', 'kkp:LAST DANCE:straight', 'PPK:FLOOR SHOW:sweep', 'KK:DRUM ROLL:flip'),
    moves: make({ kick: { startup: 7, dmg: 70 }, kick2: { startup: 6, dmg: 62 }, punch: { startup: 4, dmg: 40 }, punch2: { startup: 4, dmg: 40 } }),
    specials: {
      s: { name: 'CYCLONE HEELS', ...mv(8, 36, 13, 32, 22, 3.5, [-50, 128, 60, 200], W.leg, [4, 6, 60, 110, -60, -90, 4, -30, 96, 94], { spin: 6, hits: 4, every: 9, vy: 10, knock: 1 }), amp: amp('FINAL SPIN', 5, 6, 14, 50, WIDE, W.leg, HIGHKICK) },
      f: { name: 'COMET WHEEL', ...mv(12, 14, 15, 94, 0, 9, [-20, 112, 20, 200], W.coil, [160, 150, 160, 170, 200, 190, 220, 215, 130, 135], { dash: 11, level: 'overhead', vy: 10, knock: 1 }), amp: amp('COMET TAIL', 5, 6, 14, 54, WIDE, W.coil, FLIP) },
      d: { name: 'SUN FLIP', ...mv(4, 17, 6, 108, 0, 3, [-20, 108, 40, 250], W.coil, [-50, -40, -60, -20, -80, -40, 152, 142, 40, -10], { rise: 17, inv: 7, vy: 13, knock: 1, landRec: 16 }), amp: amp('DOUBLE SUN', 3, 15, 6, 56, [-30, 120, 20, 270], W.coil, FLIP, { rise: 13, vy: 16, landRec: 6 }) },
    },
    super: { name: 'CARNIVAL FINALE', ...mv(8, 18, 26, 30, 40, 0, [0, 110, 40, 185], W.coil, [-28, -4, 10, 90, -30, 30, 96, 94, -6, -12], { hold: 1, dash: 17, flurry: { hits: 9, every: 5, dmg: 18, finish: 80 } }) },
  },
  bruno: {
    name: 'BRUNO', style: 'POWER GRABS', from: 'TITAN ARENA', stage: 'arena', head: 'bruno', ui: '#f4564a',
    hp: 1060, walk: 3.8, back: 3, jumpV: 18.2, jumpX: 5.4, gravity: 0.95,
    build: { s: 1.1 },
    idle: [16, 4, 40, 104, 10, 96, 40, -10, -30, -48], quote: 'THE CROWD WANTS MORE!', win: 'win1',
    combos: combos(1.02, 'ppp:BELL RINGER:hammer', 'ppk:BOOT SHOW:roundhouse', 'pkp:BIG SWING:lariat', 'kp:SKULL CRUSH:headbutt', 'PPp:SKY LIFT:upper', 'KK:TREE FELLER:sweep'),
    moves: make({ punch: { startup: 5, dmg: 48, box: [0, 124, 125, 195] }, punch2: { startup: 5, dmg: 50, box: [0, 130, 120, 200] }, kick: { startup: 9, dmg: 82 }, kick2: { startup: 8, dmg: 72 }, cpunch: { dmg: 48 }, throw: { dmg: 135, grab: 130 } }),
    specials: {
      s: { name: 'BULL RUSH', ...mv(11, 16, 16, 118, 0, 11, [0, 112, 60, 190], [-16, 0, 50, 100, -100, -20, 60, -10, -10, -56], [50, 30, -30, 60, 60, 130, 76, 0, -56, -52], { dash: 12.5, breaks: 1, vy: 11, knock: 1 }), amp: amp('RAGING BULL', 5, 6, 14, 60, WIDE, W.coil, [-26, -20, 150, 160, 150, 160, 40, -10, -30, -40]) },
      f: { name: 'TITAN SLAM', ...mv(4, 5, 26, 165, 0, 0, [0, 0, 0, 0], POSES.hold, [14, 6, 88, 96, 80, 92, 44, -10, -30, -46], { grab: 150, slam: 1 }), amp: { name: 'SKY SLAM', bounce: 1, dmg: 45, vy: 19 } },
      d: { name: 'GROUND POUND', ...mv(11, 14, 16, 88, 0, 6, [0, 60, 0, 60], W.over, [58, 40, 34, 20, 14, 10, 92, -24, 20, -72], { wave: 17, level: 'low', vy: 12, knock: 1 }), amp: amp('AFTERSHOCK', 7, 14, 12, 60, [0, 70, 0, 80], W.over, [58, 40, 34, 20, 14, 10, 92, -24, 20, -72], { wave: 19, lunge: 0 }) },
    },
    super: { name: 'WORLD BREAKER', ...mv(13, 28, 24, 270, 0, 13, [0, 60, 0, 140], W.over, [58, 40, 34, 20, 14, 10, 92, -24, 20, -72], { wave: 23, vy: 17, knock: 1 }) },
  },
  volt: {
    name: 'VOLT', style: 'TRICKY SHOCKS', from: 'POWER STATION', stage: 'station', head: 'volt', ui: '#66e0ff',
    hp: 1070, walk: 4.9, back: 4, jumpV: 18.8, jumpX: 6.6, gravity: 0.93,
    build: { s: 1.02 },
    idle: [4, 4, 66, 140, 40, 134, 26, -4, -26, -40], quote: 'YOU LOOK A LITTLE SHOCKED.', win: 'win2',
    combos: combos(0.95, 'pppp:FOUR AMPS:straight', 'ppk:SHORT CIRCUIT:knee', 'ppP:GROUND WIRE:sweep', 'kpp:BLACKOUT:hammer', 'pkp:POWER SURGE:upper', 'KK:TRIP SWITCH:sweep'),
    moves: make({ punch: { startup: 4, dmg: 42 }, punch2: { startup: 4, dmg: 42 }, kick: { dmg: 70 } }),
    specials: {
      s: { name: 'STATIC FIELD', ...mv(8, 32, 14, 36, 22, 1.2, [-90, 112, 0, 210], [24, 20, 30, 140, 30, 140, 60, -30, 20, -60], [4, -20, 130, 60, -130, -60, 40, -30, -40, 30], { field: 1, hits: 4, every: 8, vy: 10, knock: 1 }), amp: amp('OVERLOAD', 5, 8, 14, 54, [-120, 165, 0, 260], [24, 20, 30, 140, 30, 140, 60, -30, 20, -60], [4, -20, 130, 60, -130, -60, 40, -30, -40, 30], { field: 1 }) },
      f: { name: 'THUNDER DASH', ...mv(10, 9, 18, 98, 0, 10, [0, 112, 70, 190], [10, 6, -60, 40, 50, 120, 60, -10, -10, -56], [40, 14, 94, 92, -60, -20, 70, 0, -56, -52], { dash: 18, vy: 9, knock: 1 }), amp: amp('THUNDER RISE', 5, 6, 14, 54, WIDE, W.coil, UP) },
      d: { name: 'LIVE WIRE', ...mv(13, 3, 19, 64, 24, 5, null, W.over, [48, 34, 40, 30, 20, 20, 80, -24, 20, -70], { level: 'low', shot: { kind: 'spark', speed: 6.6, y: 24, r: 26, hits: 1 } }), amp: amp('LIVE CHAIN', 7, 3, 13, 52, null, W.over, [48, 34, 40, 30, 20, 20, 80, -24, 20, -70], { shot: { kind: 'spark', speed: 12, y: 34, r: 34, hits: 1 } }) },
    },
    super: { name: 'THUNDERSTORM', ...mv(14, 50, 16, 70, 34, 2, null, [20, 10, 30, 140, 30, 140, 50, -20, 10, -50], [-10, -20, 172, 178, -30, 40, 20, -4, -20, -10], { storm: 4, vy: 15 }) },
  },
};
const ROSTER = Object.keys(CHARS);
for (const c of Object.values(CHARS)) {
  c.moves.s = c.specials.s; c.moves.sf = c.specials.f; c.moves.sd = c.specials.d; c.moves.x = c.super;
  for (const k of ['s', 'sf', 'sd']) c.moves[k].special = 1;
  c.moves.x.super = 1;
}
