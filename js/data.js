// Fighters: their numbers, normal attacks, combo strings and special moves. Change numbers here to rebalance the game.
//
// Buttons: 1 light punch, 2 heavy punch, 3 light kick, 4 heavy kick. f, b, d, u = forward, back, down, up.
// Move times are frames (60 per second). box = [near, far, bottom, top], measured from the feet.
// level: 'high' any block, and a crouching fighter ducks under it. 'mid' any block, cannot be ducked.
//        'low' must be blocked crouching. 'overhead' must be blocked standing.
// amp: the extra attack when Amplify is pressed during a special. It costs one part of the power bar. Its effect is one of
//      launch (combo goes on), hard (more damage), swap (throws them behind you), stun, drain (takes power), more (a stronger version).
// Special moves always leave the attacker open after a block: see "guarded" in sim.js.

// ---------- moves everybody has ----------
const BASE = {
  throw: mv(4, 3, 26, 125, 0, 0, [0, 0, 0, 0], POSES.hold, [14, 6, 88, 96, 80, 92, 44, -10, -30, -46], { grab: 122 }),
  cthrow: mv(1, 1, 6, 36, 34, 1.5, null, POSES.hold, [-6, 6, 88, 96, 80, 92, -8, -20, 100, -20], { restand: 1 }), // in a combo, for one part of the power bar: stands them up again
  toss: mv(14, 3, 17, 125, 0, 10, null, [-14, -8, 168, 196, 158, 186, 26, -8, -20, -46], [34, 20, 96, 90, 90, 88, 60, -8, -40, -46], { shot: { kind: 'object', speed: 13, y: 112, r: 36, hits: 1 }, toss: 1, vy: 13, knock: 1 }),
};
const TAG = { launch: 'Launches', hard: 'More damage', swap: 'Switches sides', stun: 'Stuns', drain: 'Drains power', more: 'Stronger' };
const EFFECT = { launch: { launch: 1, vy: 17 }, hard: { vy: 9, push: 12 }, swap: { swap: 1, vy: 13 }, stun: { knock: 0, stun: 46, push: 2 }, drain: { drain: 30, vy: 9, push: 10 }, more: {} };
const amp = (name, effect, startup, active, recovery, dmg, box, wind, hit, more) => ({ name, effect, ...mv(startup, active, recovery, dmg, 0, 2.5, box, wind, hit), special: 1, amped: 1, knock: 1, lunge: 12, ...EFFECT[effect], ...more });

// Poses that several specials share
const W = { coil: [36, 18, -20, 40, 30, 110, ...LC], over: [-14, -8, 168, 196, 158, 186, 26, -8, -20, -46], leg: [-4, 4, 50, 120, 10, 110, 100, -20, -10, -24], pull: [-14, 4, -40, 30, -60, 10, 46, -4, -10, -50], tuck: [24, 20, 30, 140, 30, 140, 60, -30, 20, -60], stomp: [48, 34, 40, 30, 20, 20, 80, -24, 20, -70] };
const H = { up: [-14, -20, 168, 176, -30, 40, 30, -10, -20, -30], kick: [-34, -8, 20, 90, -50, -20, 2, -6, 134, 130], flip: [-60, -40, -60, -20, -80, -40, 152, 142, 40, -10], palm: [28, 10, 88, 92, 80, 96, 52, -8, -44, -42], rise: [-14, -20, 170, 178, -30, 40, 74, -20, -10, -30], heave: [-26, -20, 150, 160, 150, 160, 40, -10, -30, -40], pound: [58, 40, 34, 20, 14, 10, 92, -24, 20, -72], one: [30, 14, 96, 94, -60, -10, 54, -8, -44, -44], star: [4, -20, 130, 60, -130, -60, 40, -30, -40, 30], cast: [-8, -14, 150, 168, 60, 100, 24, -6, -22, -34], calm: [-4, 2, 96, 150, 70, 20, 34, -14, -24, -46], elbow: [30, 14, 84, 170, -40, 40, 64, -4, -50, -48], knee: [-6, 6, 60, 120, 20, 110, -8, -20, 112, -20], power: [-10, -14, 40, 150, -30, 120, 50, -24, -34, -30], splash: [70, 20, 120, 110, 110, 100, -20, -40, -40, -60], stompAir: [10, 14, 60, 120, -40, 40, 60, 10, 50, 0], diveKick: [18, 8, -40, 10, -70, -20, 80, -50, 46, 44], slideKick: [-54, 10, -20, 20, -60, -40, 80, 84, 60, -20], low: [54, 30, 30, 16, 10, 0, 92, -30, 10, -72] };
const WIDE = [-10, 160, 20, 270];

// Ways a special can work, so the list below stays short. They all take a name, an input and the amplified version.
const shot = (name, key, kind, dmg, speed, o, a) => ({ name, key, ...mv(13, 3, 20, dmg, 24, 7, null, o.wind || W.pull, o.hit || H.palm, { shot: { kind, speed, y: 108, r: 30, hits: 1, ...o.shot }, ...o.more }), amp: a });
const lob = (name, key, kind, dmg, o, a) => ({ name, key, ...mv(14, 3, 19, dmg, 24, 4, null, W.over, o.hit || H.one, { shot: { kind, speed: 7.4, y: 150, r: 26, hits: 1, arc: 11, ...o.shot }, knock: 1, vy: 11, ...o.more }), amp: a });
const leap = (name, key, dmg, max, hit, o, a) => ({ name, key, ...mv(7, 46, 4, dmg, 24, 6, [-34, 96, -20, 110], W.coil, hit, { rise: 16.5, leap: max, level: 'overhead', knock: 1, vy: 10, landRec: 19, ...o }), amp: a });
const boost = (name, key, buff, time, note, o, a) => ({ name, key, note, ...mv(16, 6, 12, 0, 0, 0, null, W.tuck, H.power, { buff, time, ...o }), amp: { name: a, effect: 'more', ...mv(10, 6, 12, 0, 0, 0, null, W.tuck, H.power), special: 1, amped: 1, buff, time: time * 1.7, twice: 1, ...o } });
const trap = (name, key, kind, dmg, at, note, o, a) => ({ name, key, note, ...mv(15, 4, 17, dmg, 24, 3, null, W.stomp, H.low, { trap: at, life: 420, kind, knock: 1, vy: 13, ...o }), amp: { name: a, effect: 'more', ...mv(9, 4, 15, Math.round(dmg * 1.15), 24, 3, null, W.stomp, H.low), special: 1, amped: 1, trap: at + 170, life: 540, kind, knock: 1, vy: 14, ...o } });

// 'buttons:NAME:second hit.third hit'. The first hit is the fighter's own normal or command attack, the last one is a finisher.
const strings = list => list.map(s => { const [seq, name, h] = s.split(':'); return { seq, name, hits: h.split('.') }; });

const CHARS = {
  kaito: {
    name: 'KAITO', style: 'BALANCED', from: 'HARBOR DOJO', stage: 'harbor', head: 'kaito', ui: '#35b6c0', blurb: 'A bit of everything: a shot, a rise and a long reach.',
    hp: 990, walk: 4.5, back: 3.7, jumpV: 18.6, jumpX: 6.4, gravity: 0.92, pow: 1, might: 0.98, build: { s: 1 },
    idle: [10, 6, 48, 128, 12, 118, 32, -8, -22, -46], quote: 'THE SEA NEVER STOPS.', win: 'win2', stats: [3, 3, 3], ai: { far: 'n', mid: ['n', 'f', 'u'], near: ['f', 'd'], air: 'd', up: 'd' },
    base: { 1: 'seiken', 2: 'ridge', 3: 'maegeri', 4: 'mawashi', d1: 'lowjab', d2: 'rise', d3: 'shin', d4: 'lowsweep', j1: 'airjab', j2: 'airchop', j3: 'airknee', j4: 'airheel', f2: 'wavehook', b3: 'lowkick', f4: 'tideaxe' },
    strings: strings(['112:THREE WAVES:wavehook.twinpalm', '114:HIGH TIDE:gut.mawashi', '124:BREAKWATER:ridge.tideaxe', '23:CROSSING:mawashi', '212:RIP CURRENT:gut.crest', '343:UNDERTOW:maegeri.sweep', '44:BIG SWELL:spinback', 'f212:HOOK AND LINE:elbow.twinpalm', 'b32:ANKLE DEEP:crest', 'b342:LOW TIDE:knee.chop']),
    specials: {
      n: shot('TIDE PALM', 'bf1', 'wave', 74, 9, {}, amp('TWIN TIDE', 'hard', 7, 3, 20, 92, null, W.coil, H.palm, { shot: { kind: 'wave', speed: 14, y: 108, r: 34, hits: 1 } })),
      f: { name: 'WHIRLPOOL KICK', key: 'bf4', ...mv(9, 32, 14, 40, 22, 4, [-40, 122, 70, 190], W.leg, [4, 6, 60, 110, -60, -90, 4, -30, 94, 92], { spin: 5.2, hits: 3, every: 10, vy: 9, knock: 1 }), amp: amp('RIPTIDE KICK', 'swap', 5, 6, 14, 70, WIDE, W.leg, H.kick) },
      b: { name: 'UNDERTOW', key: 'db3', note: 'Pulls them in', ...mv(13, 8, 22, 60, 34, 0, null, W.stomp, [10, 4, 40, 20, 60, 40, 80, -26, 20, -66], { pillar: 420, wait: 13, kind: 'water', pull: 1, level: 'low' }), amp: amp('WHIRLPOOL', 'launch', 7, 8, 18, 54, null, W.coil, H.heave, { pillar: 460, wait: 6, lunge: 0, kind: 'water' }) },
      d: { name: 'RISING CREST', key: 'df2', ...mv(4, 18, 6, 98, 0, 3, [-10, 98, 60, 250], W.coil, H.rise, { rise: 17, inv: 8, vy: 13, knock: 1, landRec: 18 }), amp: amp('SECOND CREST', 'launch', 3, 15, 6, 60, [-30, 120, 20, 270], W.coil, H.rise, { rise: 13, vy: 16, landRec: 6 }) },
      u: leap('BREAKING WAVE', 'db4', 92, 9, H.diveKick, {}, amp('WASH OUT', 'hard', 5, 6, 16, 72, WIDE, W.coil, H.palm)),
    },
    super: { name: 'GREAT TSUNAMI', ...mv(12, 4, 34, 47, 30, 3, null, W.pull, [30, 10, 88, 92, 80, 96, 56, -8, -50, -42], { shot: { kind: 'tsunami', speed: 8, y: 100, r: 56, hits: 6 }, vy: 15 }) },
  },
  zara: {
    name: 'ZARA', style: 'SPINNING KICKS', from: 'CARNIVAL STREET', stage: 'carnival', head: 'zara', ui: '#ffdc4c', blurb: 'Always turning. Hard to read, quick to cross you up.',
    hp: 1000, walk: 5.4, back: 4.4, jumpV: 19.2, jumpX: 7.2, gravity: 0.94, pow: 0.92, might: 1.07, quick: 1, build: { s: 0.96 },
    idle: [16, 0, 70, 130, -30, 40, 44, -16, -26, -50], quote: 'KEEP UP WITH THE MUSIC!', win: 'win1', stats: [2, 5, 2], ai: { far: 'u', mid: ['f', 'b'], near: ['n', 'f'], air: 'd', up: 'd' },
    base: { 1: 'slap', 2: 'spinfist', 3: 'meialua', 4: 'armada', d1: 'lowpalm', d2: 'risefork', d3: 'lowheel', d4: 'floorsweep', j1: 'airjab', j2: 'airclub', j3: 'airheel', j4: 'airwheel', f4: 'sunheel', b4: 'sweep', f3: 'knee' },
    strings: strings(['113:ONE TWO STEP:hook.meialua', '31:SAMBA:spinfist', '334:SAMBA STORM:meialua.sunflip', '343:LAST DANCE:sunheel.floorsweep', '134:HIGH NOTE:meialua.armada', '21:MARACA:slap', '244:DRUM ROLL:spinback.sunheel', 'f43:SUNRISE:sunflip', 'f342:PARADE:lowkick.sledge', 'b43:FLOOR SHOW:sunflip', '4433:ENCORE:sweep.knee.sunheel']),
    specials: {
      n: { name: 'CYCLONE HEELS', key: 'db4', ...mv(8, 36, 13, 32, 22, 3.5, [-50, 128, 60, 200], W.leg, [4, 6, 60, 110, -60, -90, 4, -30, 96, 94], { spin: 6, hits: 4, every: 9, vy: 10, knock: 1 }), amp: amp('FINAL SPIN', 'launch', 5, 6, 14, 50, WIDE, W.leg, H.kick) },
      f: { name: 'COMET WHEEL', key: 'bf3', ...mv(12, 14, 15, 94, 0, 9, [-20, 112, 20, 200], W.coil, [160, 150, 160, 170, 200, 190, 220, 215, 130, 135], { dash: 11, wheel: 1, level: 'overhead', vy: 10, knock: 1 }), amp: amp('COMET TAIL', 'swap', 5, 6, 14, 70, WIDE, W.coil, H.flip) },
      b: { name: 'STAGE SLIDE', key: 'bf4', note: 'Slides through them', ...mv(10, 17, 15, 70, 24, 3, [-20, 96, 0, 60], W.coil, H.slideKick, { dash: 14, thru: 1, level: 'low' }), amp: amp('CURTAIN CALL', 'launch', 6, 6, 14, 54, [-160, 160, 20, 270], W.leg, H.kick, { turnTo: 1 }) },
      d: { name: 'SUN FLIP', key: 'df3', ...mv(4, 17, 6, 108, 0, 3, [-20, 108, 40, 250], W.coil, [-50, -40, -60, -20, -80, -40, 152, 142, 40, -10], { rise: 17, inv: 7, vy: 13, knock: 1, landRec: 16 }), amp: amp('DOUBLE SUN', 'hard', 3, 15, 6, 96, [-30, 120, 20, 270], W.coil, H.flip, { rise: 13, vy: 10, landRec: 10 }) },
      u: lob('FIRECRACKERS', 'db1', 'cracker', 70, { shot: { speed: 8 } }, amp('GRAND FINALE', 'stun', 8, 3, 16, 56, null, W.over, H.one, { shot: { kind: 'cracker', speed: 10, y: 150, r: 34, hits: 1, arc: 8 }, lunge: 0 })),
    },
    super: { name: 'CARNIVAL FINALE', ...mv(8, 18, 26, 30, 40, 0, [0, 110, 40, 185], W.coil, [-28, -4, 10, 90, -30, 30, 96, 94, -6, -12], { hold: 1, dash: 17, flurry: { hits: 9, every: 5, dmg: 18, finish: 80 } }) },
  },
  bruno: {
    name: 'BRUNO', style: 'POWER GRABS', from: 'TITAN ARENA', stage: 'arena', head: 'bruno', ui: '#f4564a', blurb: 'Slow and huge. One good grab changes the round.',
    hp: 1070, walk: 3.8, back: 3, jumpV: 18.2, jumpX: 5.4, gravity: 0.95, pow: 1.08, might: 0.96, build: { s: 1.1 },
    idle: [16, 4, 40, 104, 10, 96, 40, -10, -30, -48], quote: 'THE CROWD WANTS MORE!', win: 'win1', stats: [5, 1, 5], ai: { far: 'b', mid: ['n', 'd', 'u'], near: ['f'], air: 'n', up: '' },
    base: { 1: 'club', 2: 'sledge', 3: 'stompkick', 4: 'bigboot', d1: 'lowpalm', d2: 'risefork', d3: 'shin', d4: 'slide', j1: 'airjab', j2: 'airclub', j3: 'airknee', j4: 'airside', f2: 'lariat', b2: 'skull', f1: 'elbow' },
    strings: strings(['112:BELL RINGER:hook.smash', '12:DOUBLE BILL:lariat', '214:MAIN EVENT:elbow.bigboot', '32:TREE FELLER:hoist', '341:BOOT SHOW:stompkick.lariat', 'f21:ROPE BREAK:skull', 'f122:SKY LIFT:gut.hoist', 'b21:HARD HEAD:smash', '1143:LAST ROUND:hook.bigboot.stompkick', '44:RINGSIDE:lariat']),
    specials: {
      n: { name: 'BULL RUSH', key: 'bf2', note: 'Runs through one hit', ...mv(11, 16, 16, 112, 0, 11, [0, 112, 60, 190], [-16, 0, 50, 100, -100, -20, 60, -10, -10, -56], [50, 30, -30, 60, 60, 130, 76, 0, -56, -52], { dash: 12.5, breaks: 1, armor: 1, vy: 11, knock: 1 }), amp: amp('RAGING BULL', 'swap', 5, 6, 14, 78, WIDE, W.coil, H.heave) },
      f: { name: 'TITAN SLAM', key: 'db1', note: 'Cannot be blocked', ...mv(4, 5, 26, 165, 0, 0, [0, 0, 0, 0], POSES.hold, [14, 6, 88, 96, 80, 92, 44, -10, -30, -46], { grab: 150, slam: 1 }), amp: { name: 'SKY SLAM', effect: 'launch', bounce: 1, dmg: 45, vy: 19 } },
      b: boost('PLAY TO THE CROWD', 'dd1', 'power', 480, 'Hits harder for 8 seconds', { hit: [-12, -16, 150, 206, 146, 200, 46, -16, -36, -36] }, 'STANDING OVATION'),
      d: { name: 'GROUND POUND', key: 'db2', ...mv(11, 14, 16, 88, 0, 6, [0, 60, 0, 60], W.over, H.pound, { wave: 17, level: 'low', vy: 12, knock: 1 }), amp: amp('AFTERSHOCK', 'hard', 7, 14, 16, 104, [0, 70, 0, 80], W.over, H.pound, { wave: 19, lunge: 0 }) },
      u: leap('BELLY FLOP', 'df4', 122, 8, H.splash, { landRec: 26, box: [-60, 90, -20, 100], startup: 9 }, amp('CANNONBALL', 'launch', 6, 8, 16, 52, [-90, 140, 0, 160], W.coil, H.pound)),
    },
    super: { name: 'WORLD BREAKER', ...mv(13, 28, 24, 270, 0, 13, [0, 60, 0, 140], W.over, H.pound, { wave: 23, vy: 17, knock: 1 }) },
  },
  volt: {
    name: 'VOLT', style: 'TRAPS AND SHOCKS', from: 'POWER STATION', stage: 'station', head: 'volt', ui: '#66e0ff', blurb: 'Leaves the floor charged and waits for you to step on it.',
    hp: 970, walk: 4.9, back: 4, jumpV: 18.8, jumpX: 6.6, gravity: 0.93, pow: 0.96, might: 0.87, quick: 1, build: { s: 1.02 },
    idle: [4, 4, 66, 140, 40, 134, 26, -4, -26, -40], quote: 'YOU LOOK A LITTLE SHOCKED.', win: 'win2', stats: [3, 4, 3], ai: { far: 'd', mid: ['f', 'b', 'u'], near: ['n', 'f'], air: 'f', up: 'n' },
    base: { 1: 'leadline', 2: 'corkscrew', 3: 'sidekick', 4: 'hookkick', d1: 'lowjab', d2: 'rise', d3: 'shin', d4: 'lowsweep', j1: 'airjab', j2: 'airchop', j3: 'airside', j4: 'airturn', f1: 'bodyshot', b4: 'spinback', f3: 'lowkick' },
    strings: strings(['111:THREE AMPS:leadline.corkscrew', '1122:FOUR AMPS:leadline.bodyshot.shockdrop', '123:SHORT CIRCUIT:bodyshot.sidekick', '214:BLACKOUT:leadline.arckick', '34:GROUND WIRE:hookkick', '332:TRIP SWITCH:lowkick.shockdrop', 'f124:LIVE WIRE ACT:corkscrew.arckick', 'f13:BREAKER BOX:sweep', 'b42:SURGE:corkscrew', 'f324:POWER CUT:bodyshot.arckick']),
    specials: {
      n: { name: 'STATIC FIELD', key: 'db2', ...mv(8, 32, 14, 36, 22, 1.2, [-90, 112, 0, 210], W.tuck, H.star, { field: 1, hits: 4, every: 8, vy: 10, knock: 1 }), amp: amp('OVERLOAD', 'drain', 5, 8, 14, 74, [-120, 165, 0, 260], W.tuck, H.star, { field: 1 }) },
      f: { name: 'THUNDER DASH', key: 'bf2', ...mv(10, 9, 18, 98, 0, 10, [0, 112, 70, 190], [10, 6, -60, 40, 50, 120, 60, -10, -10, -56], [40, 14, 94, 92, -60, -20, 70, 0, -56, -52], { dash: 18, vy: 9, knock: 1 }), amp: amp('THUNDER RISE', 'launch', 5, 6, 14, 54, WIDE, W.coil, H.up) },
      b: trap('SHOCK PLATE', 'db3', 'plate', 66, 130, 'A trap that waits on the floor', { knock: 0, stun: 44, push: 1 }, 'SECOND PLATE'),
      d: { name: 'LIVE WIRE', key: 'db1', ...mv(13, 3, 19, 64, 24, 5, null, W.over, W.stomp, { level: 'low', shot: { kind: 'spark', speed: 6.6, y: 24, r: 26, hits: 1 } }), amp: amp('LIVE CHAIN', 'stun', 7, 3, 13, 52, null, W.over, W.stomp, { shot: { kind: 'spark', speed: 12, y: 34, r: 34, hits: 1 } }) },
      u: shot('BALL LIGHTNING', 'bf1', 'orb', 30, 3.4, { shot: { hits: 3, r: 36, y: 116 }, more: { push: 1.4, recovery: 22 }, hit: H.calm }, amp('STORM CELL', 'launch', 8, 4, 16, 52, null, W.pull, H.palm, { shot: { kind: 'orb', speed: 9, y: 116, r: 42, hits: 1 } })),
    },
    super: { name: 'THUNDERSTORM', ...mv(14, 50, 16, 70, 34, 2, null, [20, 10, 30, 140, 30, 140, 50, -20, 10, -50], [-10, -20, 172, 178, -30, 40, 20, -4, -20, -10], { storm: 4, vy: 15 }) },
  },
  nyx: {
    name: 'NYX', style: 'SHADOW TRICKS', from: 'SHADOW GUILD', stage: 'rooftop', head: 'nyx', ui: '#a868ff', blurb: 'Fades out, appears behind you, and is gone again.',
    hp: 990, walk: 5.3, back: 4.5, jumpV: 19.4, jumpX: 7.4, gravity: 0.95, pow: 0.92, might: 1.04, quick: 1, build: { s: 0.96 },
    idle: [18, 4, 30, 118, 60, 140, 54, -22, -26, -58], quote: 'YOU NEVER SAW ME.', win: 'win2', stats: [2, 5, 2], ai: { far: 'n', mid: ['f', 'n', 'u'], near: ['f', 'd'], air: 'd', up: 'd' },
    base: { 1: 'knifehand', 2: 'crosscut', 3: 'shadowknee', 4: 'scythe', d1: 'lowjab', d2: 'risefork', d3: 'anklecut', d4: 'slide', j1: 'airchop', j2: 'airclub', j3: 'dive', j4: 'airturn', f2: 'elbow', b1: 'anklecut', f4: 'duskdrop' },
    strings: strings(['112:NIGHTFALL:knifehand.crosscut', '124:EVENING STAR:elbow.scythe', '21:TWO KNIVES:backfist', '232:MOON CUT:shadowknee.duskdrop', '314:SHADOW TRAP:knifehand.sweep', '34:HALF LIGHT:scythe', 'f212:DUSK FANG:anklecut.fangrise', 'b12:ANKLE BITER:fangrise', 'b134:NO FOOTPRINTS:shadowknee.scythe', 'f43:LAST LIGHT:shadowknee']),
    specials: {
      n: shot('KUNAI', 'bf1', 'kunai', 58, 13, { wind: W.over, hit: [34, 16, 92, 90, -50, 30, 56, -6, -44, -46], shot: { y: 118, r: 20 }, more: { startup: 11 } }, amp('KUNAI RAIN', 'hard', 6, 3, 20, 88, null, W.over, [34, 16, 92, 90, 80, 86, 56, -6, -44, -46], { shot: { kind: 'kunai', speed: 17, y: 112, r: 30, hits: 1 } })),
      f: { name: 'SHADOW STEP', key: 'db4', note: 'Appears behind them', ...mv(16, 5, 18, 86, 0, 6, [0, 122, 50, 190], [30, 24, 40, 130, 40, 130, 74, -40, 20, -66], H.elbow, { warp: 1, inv: 12, vy: 10, knock: 1 }), amp: amp('MOON RISE', 'launch', 5, 6, 14, 52, WIDE, W.coil, H.up) },
      b: boost('NIGHT VEIL', 'dd3', 'veil', 420, 'Hard to see, and faster', {}, 'DEEP NIGHT'),
      d: { name: 'CRESCENT FLIP', key: 'df4', ...mv(4, 17, 6, 90, 0, 3, [-20, 108, 40, 250], W.coil, H.flip, { rise: 17, inv: 7, vy: 13, knock: 1, landRec: 17 }), amp: amp('VANISH DROP', 'swap', 3, 15, 6, 68, [-30, 120, 20, 270], W.coil, H.flip, { rise: 13, landRec: 10 }) },
      u: { name: 'SHADOW SNARE', key: 'db2', note: 'Holds their feet', ...mv(14, 8, 23, 44, 40, 0, null, W.stomp, H.low, { pillar: 380, wait: 15, kind: 'snare', level: 'low' }), amp: amp('DRAGGED UNDER', 'hard', 7, 8, 18, 84, null, W.stomp, H.heave, { pillar: 420, wait: 6, lunge: 0, kind: 'snare' }) },
    },
    super: { name: 'THOUSAND SHADOWS', ...mv(8, 18, 26, 30, 40, 0, [0, 110, 40, 185], W.coil, H.elbow, { hold: 1, dash: 18, flurry: { hits: 11, every: 4, dmg: 15, finish: 78 } }) },
  },
  ember: {
    name: 'EMBER', style: 'FIRE AT RANGE', from: 'CARNIVAL FIRE SHOW', stage: 'carnival', head: 'ember', ui: '#ff7a28', blurb: 'Fills the screen with fire and dances around the edges.',
    hp: 1050, walk: 4.5, back: 4, jumpV: 18.6, jumpX: 6.2, gravity: 0.9, pow: 0.96, might: 1.10, build: { s: 0.98 },
    idle: [2, 2, 40, 110, -20, 60, 24, -6, -20, -38], quote: 'CAREFUL. THE STAGE IS STILL HOT.', win: 'win1', stats: [4, 2, 3], ai: { far: 'n', mid: ['f', 'n', 'u'], near: ['d', 'b'], air: 'd', up: 'd' },
    base: { 1: 'fan', 2: 'twirl', 3: 'toeflick', 4: 'candle', d1: 'lowpalm', d2: 'rise', d3: 'lowheel', d4: 'lowsweep', j1: 'airjab', j2: 'airclub', j3: 'airsplit', j4: 'airheel', f2: 'curtain', b2: 'scorch', f3: 'lowkick' },
    strings: strings(['112:HOT HANDS:fan.curtain', '122:SLOW BURN:twirl.scorch', '13:SPARK:toeflick', '213:ASHFALL:fan.sweep', '341:FLASH POINT:candle.flareup', '334:WILDFIRE:knee.candle', 'f213:CINDER STEP:backfist.lowkick', 'f22:OPEN FLAME:flareup', 'b24:STAGE FRIGHT:candle', 'f312:MATCH AND WICK:gut.scorch']),
    specials: {
      n: shot('FIREBALL', 'bf1', 'fire', 72, 8.5, { hit: [26, 8, 92, 90, -60, -10, 50, -8, -44, -42] }, amp('TWIN FLAME', 'hard', 7, 3, 20, 90, null, W.coil, H.palm, { shot: { kind: 'fire', speed: 14, y: 110, r: 34, hits: 1 } })),
      f: { name: 'FLAME PILLAR', key: 'db2', ...mv(14, 8, 24, 84, 0, 2, null, W.tuck, H.cast, { pillar: 460, wait: 14, vy: 13, knock: 1 }), amp: amp('ERUPTION', 'launch', 6, 8, 18, 54, null, W.tuck, [-12, -20, 168, 176, 160, 172, 24, -6, -22, -34], { pillar: 460, wait: 6, lunge: 0 }) },
      b: { name: 'FIRE WALK', key: 'bf3', note: 'Dances through them', ...mv(11, 15, 17, 78, 0, 4, [-40, 90, 10, 180], W.leg, [8, -10, 120, 110, -120, -110, 50, -10, -40, -30], { dash: 15, thru: 1, vy: 9, knock: 1 }), amp: amp('ENCORE', 'swap', 6, 6, 14, 66, [-160, 160, 20, 270], W.leg, H.kick, { turnTo: 1 }) },
      d: { name: 'HEAT WHEEL', key: 'db4', ...mv(7, 28, 15, 38, 22, 4, [-50, 122, 50, 225], W.leg, [4, 6, 80, 90, -80, -90, 4, -30, 94, 92], { spin: 4.6, hits: 3, every: 9, vy: 10, knock: 1 }), amp: amp('BACKDRAFT', 'launch', 5, 6, 14, 52, WIDE, W.leg, H.kick) },
      u: lob('TORCH TOSS', 'df1', 'torch', 74, { shot: { speed: 9.4, arc: 12 } }, amp('JUGGLING ACT', 'hard', 8, 3, 18, 92, null, W.over, H.one, { shot: { kind: 'torch', speed: 12, y: 150, r: 36, hits: 1, arc: 7 }, lunge: 0 })),
    },
    super: { name: 'PHOENIX', ...mv(12, 4, 34, 47, 30, 3, null, W.pull, [30, 10, 88, 92, 80, 96, 56, -8, -50, -42], { shot: { kind: 'phoenix', speed: 8.5, y: 105, r: 56, hits: 6 }, vy: 15 }) },
  },
  rivet: {
    name: 'RIVET', style: 'HOOK AND CRUSH', from: 'REPAIR BAY 9', stage: 'metro', head: 'rivet', ui: '#9ed03c', blurb: 'Hooks you in, then presses until something breaks.',
    hp: 1000, walk: 4.4, back: 3.5, jumpV: 18, jumpX: 5.6, gravity: 0.97, pow: 1.04, might: 0.86, build: { s: 1.08 },
    idle: [8, 2, 34, 96, 14, 90, 30, -8, -24, -42], quote: 'REPAIRS COMPLETE. OPPONENT IS NOT.', win: 'win2', stats: [4, 2, 4], ai: { far: 'u', mid: ['n', 'f', 'u'], near: ['d', 'f'], air: 'f', up: 'd' },
    base: { 1: 'piston', 2: 'wrecker', 3: 'servoknee', 4: 'crusher', d1: 'lowjab', d2: 'rise', d3: 'shin', d4: 'slide', j1: 'airjab', j2: 'airclub', j3: 'airknee', j4: 'airheel', f1: 'gut', b1: 'pressdown', f2: 'shunt' },
    strings: strings(['111:ASSEMBLY LINE:piston.shunt', '112:QUALITY TEST:gut.wrecker', '122:HARD RESET:gut.pressdown', '232:STRESS TEST:servoknee.jack', '34:BOLT CUTTER:crusher', '314:RIVET GUN:piston.crusher', 'f121:OVERTIME:wrecker.jack', 'f124:NIGHT SHIFT:elbow.crusher', 'b12:DOWN TIME:wrecker', 'f22:LOOSE SCREW:pressdown']),
    specials: {
      n: { name: 'GRAPPLE HOOK', key: 'bf1', note: 'Pulls them in', ...mv(13, 12, 20, 56, 40, 0, [0, 60, 85, 160], W.pull, [20, 8, 91, 90, -50, 40, 50, -8, -40, -44], { reach: 27, pull: 1 }), amp: amp('REEL OVER', 'swap', 13, 7, 14, 76, WIDE, W.coil, [-30, -24, 172, 184, 160, 180, 30, -10, -26, -36]) },
      f: { name: 'PISTON CHARGE', key: 'bf2', ...mv(11, 14, 18, 102, 0, 10, [0, 114, 60, 190], [-10, 4, -70, 40, 50, 120, 50, -10, -14, -56], [36, 14, 94, 92, -60, 20, 66, 0, -54, -50], { dash: 12.5, vy: 10, knock: 1 }), amp: amp('OVERPRESSURE', 'hard', 7, 6, 18, 100, WIDE, [-10, 4, -50, 60, 50, 120, 30, -10, -14, -50], [32, 12, 94, 90, 80, 88, 58, -6, -50, -46]) },
      b: boost('STEEL PLATING', 'dd2', 'armor', 600, 'The next 2 hits do not stop you', {}, 'HEAVY PLATING'),
      d: { name: 'STEAM BURST', key: 'db2', ...mv(6, 14, 18, 96, 0, 8, [-90, 122, 0, 245], W.tuck, [-10, -16, 120, 110, -110, -100, 34, -10, -34, -20], { steam: 1, vy: 12, knock: 1 }), amp: amp('BOILER BLAST', 'launch', 6, 8, 14, 54, [-110, 160, 0, 270], W.tuck, [-14, -20, 150, 160, -150, -160, 34, -10, -34, -20], { steam: 1, lunge: 0 }) },
      u: shot('SAW BLADE', 'db1', 'saw', 46, 15, { shot: { hits: 2, boom: 0.42, r: 28, y: 100 }, more: { push: 3 }, wind: W.over, hit: H.one, note: 1 }, amp('BUZZ SAW', 'hard', 7, 3, 18, 88, null, W.coil, H.palm, { shot: { kind: 'saw', speed: 15, y: 104, r: 38, hits: 1 } })),
    },
    super: { name: 'ROCKET STORM', ...mv(14, 50, 16, 70, 34, 2, null, [20, 10, 30, 140, 30, 140, 50, -20, 10, -50], [6, -14, 60, 120, 50, 116, 40, -20, -20, -50], { storm: 4, rocket: 1, vy: 15 }) },
  },
  goh: {
    name: 'MASTER GOH', style: 'PATIENT COUNTERS', from: 'HARBOR TEMPLE', stage: 'harbor', head: 'goh', ui: '#e8b45c', blurb: 'Lets you make the first mistake, and sends it back.',
    hp: 1040, walk: 4.6, back: 4, jumpV: 18.4, jumpX: 6, gravity: 0.92, pow: 1.02, might: 1.03, build: { s: 0.97 },
    idle: [4, 2, 40, 112, 14, 98, 44, -20, -20, -54], quote: 'AGAIN. AND THIS TIME, BREATHE.', win: 'win2', stats: [4, 3, 3], ai: { far: '', mid: ['f', 'n'], near: ['n', 'u'], air: 'n', up: 'u' },
    base: { 1: 'openpalm', 2: 'cloudhands', 3: 'toekick', 4: 'lotus', d1: 'lowpalm', d2: 'risefork', d3: 'shin', d4: 'lowsweep', j1: 'airchop', j2: 'airclub', j3: 'airknee', j4: 'airside', f1: 'innerelbow', b2: 'gavel', f2: 'twinpalm' },
    strings: strings(['112:FOUR WINDS:openpalm.twinpalm', '122:TEA CEREMONY:innerelbow.gavel', '214:LOTUS POND:openpalm.lotus', '23:HUMBLE BOW:sweep', '313:CRANE LESSON:innerelbow.crane', '34:QUIET RIVER:lotus', 'f112:OLD ROAD:gut.cloudhands', 'f13:MOUNTAIN GATE:crane', 'b21:LAST WORD:innerelbow', 'f234:LONG BREATH:toekick.lotus']),
    specials: {
      n: { name: 'IRON PALM', key: 'bf1', ...mv(9, 4, 18, 84, 26, 6, [0, 152, 70, 200], W.pull, H.palm, { lunge: 13 }), amp: amp('ECHO PALM', 'stun', 7, 4, 14, 52, WIDE, W.pull, [32, 12, 90, 92, -60, 20, 58, -6, -50, -46]) },
      f: { name: 'ROLLING STONE', key: 'bf3', ...mv(12, 13, 17, 86, 0, 5, [-10, 112, 0, 90], W.coil, [44, 30, 20, 60, -30, 60, 84, 78, 30, -72], { dash: 10.5, level: 'low', vy: 10, knock: 1 }), amp: amp('TEMPLE TURN', 'swap', 5, 6, 14, 72, WIDE, W.coil, H.heave) },
      b: { name: 'TEA BREAK', key: 'dd1', note: 'Wins back some health', ...mv(18, 26, 16, 0, 0, 0, null, W.tuck, [2, 4, 60, 160, 30, 90, 88, -40, 40, -80], { heal: 75 }), amp: { name: 'SECOND CUP', effect: 'more', ...mv(8, 26, 14, 0, 0, 0, null, W.tuck, [2, 4, 60, 160, 30, 90, 88, -40, 40, -80]), special: 1, amped: 1, heal: 75 } },
      d: { name: 'STILL WATER', key: 'db1', note: 'Turns an attack around', ...mv(3, 26, 20, 0, 0, 0, null, POSES.blockHigh, H.calm), counter: { name: 'STILL WATER', ...mv(5, 5, 16, 120, 0, 4, [-10, 170, 20, 230], W.coil, H.palm, { vy: 12, knock: 1, lunge: 16 }) }, amp: amp('RISING CRANE', 'launch', 5, 6, 14, 54, WIDE, W.leg, H.knee) },
      u: { name: 'TEMPLE BELL', key: 'db2', note: 'Sends shots back', ...mv(9, 16, 17, 82, 0, 7, [-70, 118, 0, 230], W.tuck, [-4, -6, 100, 96, -100, -96, 60, -20, -40, -30], { bell: 1, reflect: 1, vy: 10, knock: 1 }), amp: amp('SECOND TOLL', 'hard', 7, 8, 16, 88, [-120, 165, 0, 260], W.tuck, H.star, { bell: 1 }) },
    },
    super: { name: 'HUNDRED HANDS', ...mv(9, 18, 26, 30, 40, 0, [0, 112, 40, 185], W.coil, H.palm, { hold: 1, dash: 15, flurry: { hits: 12, every: 4, dmg: 14, finish: 84 } }) },
  },
  ren: {
    name: 'REN', style: 'BLADE AND MIND', from: 'THE EMPTY ROAD', stage: 'street', head: 'ren', ui: '#7c8cff', blurb: 'A long sword in one hand, and one more that nobody holds.',
    hp: 1010, walk: 4.6, back: 3.9, jumpV: 18.4, jumpX: 6, gravity: 0.93, pow: 1.02, might: 0.92, build: { s: 1.01 },
    idle: [12, 4, 34, 104, 30, 116, 38, -8, -28, -50], quote: 'THE SWORD ONLY FOLLOWS.', win: 'win2', stats: [4, 2, 3], ai: { far: 'n', mid: ['f', 'n', 'd'], near: ['d', 'b'], air: 'd', up: 'd' },
    base: { 1: 'thrust', 2: 'kesa', 3: 'gedan', 4: 'whirl', d1: 'lowcut', d2: 'risecut', d3: 'shin', d4: 'shear', j1: 'aircut', j2: 'aircut', j3: 'airknee', j4: 'airside', f2: 'ironwind', b2: 'cleave', b1: 'shear' },
    strings: strings(['112:SILENT EDGE:kesa.ironwind', '122:PARTED CLOUD:kesa.cleave', '24:FULL MOON:whirl', '214:NO SHEATH:thrust.shear', '312:HALF MOON:kesa.skycut', '34:COLD STEEL:whirl', 'f212:FALLING LEAF:thrust.cleave', 'b12:GRASS CUTTER:skycut', 'b134:LOW WIND:knee.whirl', 'b21:HEAVY RAIN:ironwind']),
    specials: {
      n: shot('FLYING BLADE', 'bf1', 'blade', 70, 11, { wind: W.over, hit: H.one, shot: { y: 112, r: 28 } }, amp('PINNING BLADE', 'stun', 7, 3, 14, 50, null, [-10, 4, 60, 130, 40, 120, 40, -8, -20, -44], H.palm, { shot: { kind: 'blade', speed: 16, y: 112, r: 32, hits: 1 } })),
      f: { name: 'MIND GRIP', key: 'db2', note: 'Lifts them from anywhere', ...mv(14, 8, 22, 88, 0, 2, null, [4, 10, 30, 60, 50, 130, 34, -8, -22, -44], [-6, -10, 30, 60, 128, 140, 26, -6, -24, -36], { pillar: 430, wait: 14, kind: 'mind', vy: 14, knock: 1 }), amp: amp('MIND CRUSH', 'hard', 6, 8, 20, 92, null, [-6, -10, 30, 60, 128, 140, 26, -6, -24, -36], [30, 18, 20, 60, 60, 40, 50, -10, -34, -46], { pillar: 470, wait: 6, lunge: 0, kind: 'mind' }) },
      b: { name: 'CIRCLING SWORDS', key: 'db4', note: 'Blades turn around the body', ...mv(9, 34, 15, 34, 22, 2, [-86, 122, 10, 215], [10, 6, 30, 60, 60, 150, 36, -10, -26, -46], [-4, -8, 24, 40, 130, 150, 30, -8, -26, -40], { orbit: 1, hits: 4, every: 8, vy: 10, knock: 1 }), amp: amp('SCATTER', 'swap', 5, 7, 14, 68, [-120, 165, 0, 260], W.tuck, H.star, { orbit: 1 }) },
      d: { name: 'DRAW CUT', key: 'bf2', ...mv(9, 8, 18, 108, 0, 8, [0, 158, 50, 190], [28, 14, -50, -20, 60, 120, 74, -30, 0, -64], [32, 12, 100, 92, -70, -20, 70, -2, -54, -52], { dash: 15, vy: 10, knock: 1 }), amp: amp('SKY CUT', 'launch', 5, 6, 14, 54, [-10, 172, 20, 280], W.coil, H.up) },
      u: trap('HANGING SWORD', 'db3', 'hang', 84, 150, 'Falls when they walk under it', {}, 'SECOND SWORD'),
    },
    super: { name: 'RAIN OF SWORDS', ...mv(14, 50, 16, 70, 34, 2, null, [20, 10, 30, 140, 30, 140, 50, -20, 10, -50], [-8, -16, 40, 60, 150, 166, 24, -4, -22, -14], { storm: 4, kind: 'sword', vy: 15 }) },
  },
  sora: {
    name: 'SORA', style: 'RAPID KICKS', from: 'JADE CITY GYM', stage: 'street', head: 'sora', ui: '#38d890', blurb: 'The fastest feet in the game. Never where you aimed.',
    hp: 990, walk: 5.8, back: 5, jumpV: 19.4, jumpX: 7.4, gravity: 0.95, pow: 0.89, might: 1.08, quick: 1, build: { s: 0.96 },
    idle: [6, 2, 56, 138, 30, 126, 40, -14, -22, -34], quote: 'BLINK AND YOU MISS THREE.', win: 'win1', stats: [2, 5, 2], ai: { far: 'u', mid: ['f', 'u', 'b'], near: ['n', 'f'], air: 'd', up: 'd' },
    base: { 1: 'dart', 2: 'fold', 3: 'sidesnap', 4: 'tornado', d1: 'lowjab', d2: 'rise', d3: 'shin', d4: 'sweep', j1: 'airjab', j2: 'airchop', j3: 'airside', j4: 'airsplit', f3: 'doubletap', f4: 'heeldrop', b3: 'lowkick' },
    strings: strings(['113:FOOTWORK:dart.sidesnap', '1234:LEARN TO COUNT:fold.sidesnap.tornado', '333:HEEL RAIN:sidesnap.doubletap', '3314:STREET TO SKY:sidesnap.dart.skykick', '344:TURNING SWALLOW:heeldrop.tornado', '213:JADE ARC:dart.lowkick', '43:CROSSWIND:heeldrop', 'f334:DOUBLE TIME:sidesnap.tornado', 'f43:NO LANDING:skykick', 'b34:BROOM STEP:skykick', 'b333:SMALL STEPS:sidesnap.sweep']),
    specials: {
      n: { name: 'HUNDRED HEELS', key: 'db3', ...mv(7, 38, 13, 23, 20, 1.6, [0, 138, 50, 195], W.leg, [-28, -4, 10, 90, -30, 30, 96, 94, -6, -12], { rapid: 1, creep: 1.6, hits: 6, every: 6, vy: 10, knock: 1 }), amp: amp('HEAVEN HEEL', 'launch', 5, 6, 14, 50, WIDE, W.leg, [-42, -12, 30, 90, -60, -20, 2, -6, 150, 146]) },
      f: { name: 'FLASH STEP', key: 'bf3', ...mv(9, 11, 16, 90, 0, 9, [0, 126, 60, 195], W.coil, [-30, -6, 40, 110, -50, -10, 40, -60, 98, 96], { dash: 16, vy: 9, knock: 1 }), amp: amp('TURNING STEP', 'swap', 5, 6, 14, 68, WIDE, W.leg, [-24, -30, -30, 50, 40, 110, -6, -10, 104, 102]) },
      b: { name: 'SIDEWIND', key: 'fb4', note: 'Slips back, then strikes', ...mv(19, 8, 15, 86, 0, 8, [0, 146, 60, 200], [-20, 2, 60, 130, 20, 110, 50, 0, -30, -20], [-36, -10, 10, 80, -60, -20, 0, -8, 106, 104], { hop: 6.5, inv: 14, dash: 17, vy: 10, knock: 1 }), amp: amp('TAILWIND', 'hard', 6, 6, 15, 84, WIDE, W.leg, H.kick) },
      d: { name: 'SWALLOW KICK', key: 'df4', ...mv(4, 17, 6, 92, 0, 3, [-20, 108, 40, 255], W.coil, [-36, -14, 30, 80, -60, -30, 150, 146, 30, -40], { rise: 17.5, inv: 7, vy: 13, knock: 1, landRec: 17 }), amp: amp('SECOND SWALLOW', 'hard', 3, 15, 6, 90, [-30, 120, 20, 270], W.coil, H.kick, { rise: 13, vy: 10, landRec: 10 }) },
      u: leap('FEATHER DROP', 'db4', 84, 11, H.stompAir, { rise: 18, landRec: 16 }, amp('SKIP ROPE', 'launch', 4, 7, 14, 50, WIDE, W.leg, H.kick)),
    },
    super: { name: 'THOUSAND STEPS', ...mv(7, 18, 26, 30, 40, 0, [0, 114, 40, 185], W.coil, [-28, -4, 10, 90, -30, 30, 96, 94, -6, -12], { hold: 1, dash: 18, flurry: { hits: 13, every: 4, dmg: 13, finish: 78 } }) },
  },
  kaen: {
    name: 'KAEN', style: 'FIRE AND ASH', from: 'THE BURNT GATE', stage: 'station', head: 'kaen', ui: '#ff3860', blurb: 'Steps out of the flames right behind you.',
    hp: 1110, walk: 4.9, back: 4.1, jumpV: 18.8, jumpX: 6.6, gravity: 0.94, pow: 0.99, might: 1.15, build: { s: 1.03 },
    idle: [16, 8, 24, 100, 44, 124, 46, -12, -28, -54], quote: 'I LEFT THE FIRE. IT FOLLOWED.', win: 'win1', stats: [3, 4, 3], ai: { far: 'n', mid: ['f', 'n', 'u'], near: ['d', 'f'], air: 'd', up: 'd' },
    base: { 1: 'claw', 2: 'rake', 3: 'hookheel', 4: 'mulekick', d1: 'lowpalm', d2: 'rise', d3: 'scoop', d4: 'lowsweep', j1: 'airclaw', j2: 'airclub', j3: 'airknee', j4: 'dive', f1: 'gutrip', b2: 'fang', f4: 'spinback' },
    strings: strings(['112:BRANDING:claw.hellclaw', '121:CHARCOAL:rake.gutrip', '134:PYRE WALK:hookheel.mulekick', '212:HORN DROP:gutrip.fang', '23:SINGE:sweep', '342:HEAT HAZE:lowkick.rake', 'f112:CRAWLING HEAT:scoop.hellclaw', 'f14:EMBERS:mulekick', 'b21:OLD TEETH:gutrip', 'f423:BURNT BRIDGE:rake.hookheel']),
    specials: {
      n: { name: 'GROUND FIRE', key: 'db1', ...mv(13, 3, 20, 64, 24, 5, null, W.over, W.stomp, { level: 'low', shot: { kind: 'crawl', speed: 7.6, y: 24, r: 28, hits: 1 } }), amp: amp('WILD GROUND', 'hard', 7, 3, 18, 88, null, W.over, W.stomp, { shot: { kind: 'crawl', speed: 13, y: 34, r: 36, hits: 1 } }) },
      f: { name: 'ASH STEP', key: 'db4', note: 'Appears behind them', ...mv(17, 5, 18, 88, 0, 6, [0, 122, 50, 190], [30, 24, 40, 130, 40, 130, 74, -40, 20, -66], [34, 14, 94, 90, -60, 10, 64, -8, -46, -48], { warp: 1, inv: 13, vy: 10, knock: 1 }), amp: amp('OUT OF THE ASH', 'launch', 5, 6, 14, 52, WIDE, W.coil, H.up) },
      b: boost('BURNING BLOOD', 'dd2', 'burn', 480, 'Every hit burns for extra damage', {}, 'WHITE HEAT'),
      d: { name: 'FURNACE BREATH', key: 'bf2', ...mv(10, 26, 16, 32, 22, 2.2, [20, 178, 60, 215], [-22, -26, 20, 60, -10, 40, 30, -10, -20, -46], [22, 6, -40, -10, -60, -30, 50, -12, -34, -46], { breath: 1, hits: 3, every: 8, vy: 10, knock: 1 }), amp: amp('BACKFIRE', 'swap', 5, 6, 14, 70, [-10, 190, 20, 270], W.coil, H.heave) },
      u: leap('FALLING STAR', 'df3', 96, 10, [40, 20, -60, -20, -90, -50, 70, 20, 40, 30], { kind: 'hell', landRec: 20 }, amp('CRATER', 'hard', 5, 8, 17, 80, [-110, 150, 0, 160], W.coil, H.pound)),
    },
    super: { name: 'THE GATE OPENS', ...mv(14, 50, 16, 70, 34, 2, null, [30, 20, 30, 140, 30, 140, 60, -30, 10, -60], [-12, -20, 140, 160, -140, -160, 34, -6, -34, -24], { storm: 4, kind: 'hell', vy: 15 }) },
  },
  morvane: {
    name: 'MORVANE', style: 'KEEPER OF THE TOWER', from: 'THE TOP FLOOR', stage: 'throne', head: 'morvane', ui: '#e0b040', boss: 1, blurb: 'Nobody has gone past the top floor.',
    hp: 1150, walk: 4.1, back: 3.2, jumpV: 18.2, jumpX: 5.6, gravity: 0.95, pow: 1.1, might: 0.97, build: { s: 1.14 },
    idle: [2, -4, 16, 60, -8, 40, 24, -4, -22, -34], quote: 'THE STAIRS ONLY GO DOWN FROM HERE.', win: 'win2', stats: [5, 3, 5], ai: { far: 'n', mid: ['f', 'n', 'd'], near: ['b', 'd'], air: 'd', up: 'd' },
    base: { 1: 'backhand', 2: 'maul', 3: 'march', 4: 'gate', d1: 'lowpalm', d2: 'rise', d3: 'shin', d4: 'slide', j1: 'airchop', j2: 'airclub', j3: 'airknee', j4: 'airheel', f2: 'decree', b2: 'verdict', b4: 'spinback' },
    strings: strings(['112:FIRST LAW:backhand.decree', '122:SECOND LAW:maul.verdict', '214:THIRD LAW:backhand.gate', '24:SHUT THE GATE:gate', '32:THE CLIMB:ascend', '342:LONG WAY DOWN:march.verdict', 'f212:FINAL WORD:gut.ascend', 'f23:KNEEL:march', 'b21:HEAVY CROWN:decree', 'b42:NO APPEAL:verdict']),
    specials: {
      n: shot('BLACK SUN', 'bf1', 'sun', 34, 5, { shot: { hits: 3, r: 40, y: 112 }, more: { push: 2 } }, amp('ECLIPSE', 'hard', 8, 3, 18, 100, null, W.coil, H.palm, { shot: { kind: 'sun', speed: 12, y: 112, r: 46, hits: 1 } })),
      f: { name: "KING'S STEP", key: 'db4', note: 'Appears behind them', ...mv(18, 6, 18, 96, 0, 6, [0, 132, 40, 200], W.tuck, [36, 16, 94, 92, -60, 10, 64, -8, -46, -48], { warp: 1, inv: 13, vy: 10, knock: 1 }), amp: amp('RISE, SUBJECT', 'launch', 5, 6, 14, 54, WIDE, W.coil, H.up) },
      b: { name: 'ROYAL GRIP', key: 'db1', note: 'Cannot be blocked', ...mv(6, 5, 27, 150, 0, 0, [0, 0, 0, 0], POSES.hold, [14, 6, 88, 96, 80, 92, 44, -10, -30, -46], { grab: 146, slam: 1 }), amp: { name: 'EXILE', effect: 'launch', bounce: 1, dmg: 45, vy: 19 } },
      d: { name: 'CROWN OF SPEARS', key: 'db2', ...mv(10, 14, 20, 92, 0, 6, [-60, 130, 0, 250], W.over, H.pound, { spears: 1, vy: 13, knock: 1 }), amp: amp('SECOND CROWN', 'swap', 6, 8, 16, 76, [-120, 170, 0, 260], W.tuck, H.star, { spears: 1 }) },
      u: boost('IRON DECREE', 'dd2', 'armor', 600, 'The next 2 hits do not stop you', {}, 'SECOND DECREE'),
    },
    super: { name: 'THE TOWER FALLS', ...mv(14, 50, 16, 74, 34, 2, null, [20, 10, 30, 140, 30, 140, 50, -20, 10, -50], [-10, -20, 172, 178, 160, 170, 30, -4, -26, -20], { storm: 4, kind: 'stone', vy: 15 }) },
  },
};
const EVERYONE = Object.keys(CHARS), BOSS = 'morvane', ROSTER = EVERYONE.filter(k => k !== BOSS); // the boss joins the roster once beaten
const SLOTS = ['n', 'f', 'b', 'd', 'u']; // specials by the easy input: Special alone, or with forward, back, down or up
const split = seq => { const p = /[a-z]/.test(seq[0]) ? [seq.slice(0, 2)] : [seq[0]]; for (const q of seq.slice(p[0].length)) p.push(q); return p; }; // 'f21' is forward + 2, then 1
for (const [id, c] of Object.entries(CHARS)) {
  const m = c.moves = {}; for (const k in BASE) m[k] = { ...BASE[k] }; if (id === 'bruno') m.throw = { ...m.throw, dmg: 135, grab: 130 }; m.throwB = { ...m.throw, back: 1 };
  for (const k in c.base) m[k] = strike(c, c.base[k], k.slice(-1), k[0] === 'j' ? 'air' : k[0] === 'd' ? 'crouch' : 'start');
  for (const k of ['1', '2']) m['n' + k] = { ...m['j' + k], recovery: 12, stun: 0, push: 3, launch: 1, vy: 16.5, knock: 1, box: [-10, m['j' + k].box[1], 20, 170] }; // a punch while jumping straight up launches
  c.inputs = {}; for (const k of SLOTS) { const s = c.specials[k]; s.special = 1; s.slot = k; if (s.amp.box !== undefined || s.amp.shot) s.amp.special = 1; m['s' + k] = s; c.inputs[s.key] = k; if (s.shot) s.block = s.amp.block = 10; if (s.counter) s.counter = { ...s.counter, special: 1, amp: s.amp }; }
  m.x = c.super; m.x.super = 1; c.links = {}; // what each button does inside this fighter's strings
  c.combos = c.strings.map(q => { const T = split(q.seq), n = T.length; let ch = T[0]; const levels = [m[T[0]].level]; let move;
    for (let i = 1; i < n; i++) { ch += T[i]; const h = q.hits[i - 1]; if (i === n - 1) { move = { ...strike(c, h, T[i], 'end'), finisher: q.name }; levels.push(move.level); } else { c.links[ch] = c.links[ch] || strike(c, h, T[i], 'link'); levels.push(c.links[ch].level); } }
    return { seq: q.seq, toks: T, name: q.name, move, levels }; });
  c.lifts = c.combos.filter(q => q.move.launch);
}
