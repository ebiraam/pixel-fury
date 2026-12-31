// Win rate of every fighter against every other, with the computer playing both sides.
// Run from the main folder: node tools/balance.js [fights per pair, normally 60] [easy|normal|hard]
const fs = require('fs'), vm = require('vm'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), N = +process.argv[2] || 60;
if (isMainThread) { // one thread for each difficulty
  const out = {}, L = process.argv[3] ? [process.argv[3]] : ['easy', 'normal', 'hard'];
  for (const l of L) new Worker(__filename, { workerData: { l, N } }).on('message', m => { out[l] = m; if (Object.keys(out).length === L.length) for (const k of L) { console.log(k, 'average seconds per fight:', out[k].time); console.table(out[k].m); } });
} else {
  vm.runInThisContext(['moves', 'data'].map(f => fs.readFileSync(__dirname + '/../js/' + f + '.js', 'utf8')).join('\n') + '\n' + fs.readFileSync(__dirname + '/../js/sim.js', 'utf8') + `
  ;globalThis.go = (l, N) => {
    const m = {}; let T = 0, c = 0; for (const a of EVERYONE) m[a] = {};
    for (const a of EVERYONE) for (const b of EVERYONE) {
      if (a >= b) continue; let k = 0;
      for (let n = 0; n < N; n++) { const s = n % 2, w = new World(s ? b : a, s ? a : b), x = new AI(l), y = new AI(l); let t = 0; while (w.phase !== 'match' && t++ < 60000) { w.step(x.think(w.a, w.b, w), y.think(w.b, w.a, w)); w.events = []; } const v = w.f.find(f => f.wins > 1); if (v && v.id === a) k++; T += t / 60; c++; }
      m[a][b] = Math.round(k / N * 100); m[b][a] = 100 - m[a][b];
    }
    for (const a of EVERYONE) m[a].avg = Math.round(Object.values(m[a]).reduce((p, c) => p + c, 0) / (EVERYONE.length - 1)); return { m, time: Math.round(T / c) };
  }`);
  parentPort.postMessage(go(workerData.l, workerData.N));
}
