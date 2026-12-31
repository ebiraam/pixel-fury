// Keyboard, controllers, mouse and touch, the size of the screen, and the main loop.
const MENU_KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back', KeyQ: 'prev', KeyE: 'next' }; // always the same in menus, whatever the fight buttons are
const actionOf = code => { for (const who of [0, 1]) for (const k in SET.keys[who]) if (SET.keys[who][k] === code) return [who, k]; return null; };
const setDev = (who, d) => { DEV[who] = d; if (who === 0 && !G.two) DEV[1] = d; if (d !== 'touch' && who === 0) document.body.classList.toggle('touch', false); };

addEventListener('keydown', e => {
  if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight' || e.metaKey) return; if (/^(Arrow|Space|Enter|Numpad|Backspace|Tab|Alt|Quote|Slash)/.test(e.code)) e.preventDefault();
  if (e.repeat) return; Sound.init();
  if (G.waitKey) { if (e.code === 'Escape') G.waitKey = null; else if (G.waitKey.dev === 'key' && e.code) G.gotKey(e.code); return; }
  if (G.mode === 'fight') { if (e.code === 'Escape') return G.pause(); const a = actionOf(e.code); if (!a) return; const [who, k] = a; if (k === 'pause') return G.pause(); setDev(G.two ? who : 0, 'key'); if (!G.two) KEYSET.now = who; pads[G.two ? who : 0].set(k, e.code, true); return; }
  setDev(0, 'key'); if (G.two) DEV[1] = 'key'; const a = actionOf(e.code), sel = G.mode === 'select' && G.two;
  if (sel && a && 'lrud'.includes(a[1])) return G.menuKey(a[1], a[0]); if (sel && a && '1234'.includes(a[1])) return G.menuKey('ok', a[0]);
  const m = MENU_KEYS[e.code]; if (m) return G.menuKey(m, sel && (m === 'ok' && (e.code !== 'Space' && G.lock[0]) || /^Arrow/.test(e.code)) ? 1 : 0); if (a && '1234'.includes(a[1])) G.menuKey('ok', 0);
});
const KEYSET = { now: 0 };
addEventListener('keyup', e => pads.forEach(p => { for (const k in p.held) p.held[k].delete(e.code); }));
const leave = () => { pads.forEach(p => p.clear()); if (G.mode === 'fight') G.pause(); }; addEventListener('blur', leave); document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });

// ---------- mouse and touch on the picture ----------
const spot = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1280, y = (e.clientY - r.top) / r.height * 720; return [[...(G.hot || [])].reverse().find(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h), x]; };
cv.addEventListener('pointerdown', e => { try { window.focus(); cv.focus(); } catch (x) { /* fine without */ } Sound.init(); const [h, x] = spot(e); if (h) G.click(h, x); });
cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || G.waitKey) return; const [h] = spot(e); cv.style.cursor = h ? 'pointer' : ''; if (h && typeof h[4] === 'number' && G.mode !== 'select') G.sel = h[4]; });

// ---------- controllers ----------
const padWas = {}, PAD_MENU = { 0: 'ok', 1: 'back', 4: 'prev', 5: 'next', 9: 'ok', 12: 'u', 13: 'd', 14: 'l', 15: 'r' };
function pollPads() {
  let list = []; try { list = [...navigator.getGamepads()].filter(p => p && p.connected); } catch (e) { return; /* controllers not allowed here */ }
  list.forEach((p, n) => {
    const now = new Set(), was = padWas[p.index] || new Set(), who = G.two ? Math.min(1, n) : 0; p.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.4) now.add(i); });
    const x = p.axes[0] || 0, y = p.axes[1] || 0; for (const [on, k] of [[x < -0.42, 'l'], [x > 0.42, 'r'], [y < -0.6, 'u'], [y > 0.5, 'd']]) if (on) now.add(k);
    const fresh = [...now].filter(k => !was.has(k)); if (fresh.length) { padKind = /xbox|xinput|045e/i.test(p.id) ? 'xbox' : 'ps'; setDev(who, 'pad'); }
    for (const k of fresh) {
      if (G.waitKey) { if (G.waitKey.dev === 'pad' && typeof k === 'number') G.gotKey(k); continue; }
      if (G.mode === 'fight') { const act = typeof k === 'string' ? k : Object.keys(SET.pad).find(a => SET.pad[a] === k); if (act === 'pause') G.pause(); else if (act) pads[who].set(act, 'pad' + p.index + k, true); }
      else { const m = typeof k === 'string' ? k : PAD_MENU[k]; if (m) G.menuKey(m, who); }
    }
    for (const k of was) if (!now.has(k)) for (const a in pads[who].held) pads[who].held[a].delete('pad' + p.index + k);
    padWas[p.index] = now;
  });
}

// ---------- touch buttons ----------
const useTouch = () => { TOUCH = true; if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); fit(); } DEV[0] = 'touch'; if (!G.two) DEV[1] = 'touch'; };
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') useTouch(); }, true);
const tset = (k, on) => { if (!on) { for (const p of pads) if (p.held[k]) p.held[k].delete('touch'); return; } Sound.init(); if (k === 'pause') return G.pause(); if (G.mode === 'fight') pads[0].set(k, 'touch', true); };
{
  const area = document.getElementById('touch'), btn = [...area.querySelectorAll('button')], live = new Map(); // a finger may slide from one button to the next
  const at = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.closest ? el.closest('#touch button') : null; };
  const put = (id, b) => { const old = live.get(id); if (old === b) return; if (old) { live.delete(id); if (![...live.values()].includes(old)) { old.classList.remove('on'); tset(old.dataset.k, false); } } if (b) { live.set(id, b); b.classList.add('on'); tset(b.dataset.k, true); } };
  for (const b of btn) { b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.releasePointerCapture(e.pointerId); } catch (x) { /* was not captured */ } put(e.pointerId, b); }); b.addEventListener('contextmenu', e => e.preventDefault()); }
  addEventListener('pointermove', e => { if (live.has(e.pointerId)) { const b = at(e); if (b) put(e.pointerId, b); } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => put(e.pointerId, null));

  const s = document.getElementById('stick'), knob = s.firstElementChild; let on = new Set(), cx = 0, cy = 0; // the stick centres itself where the thumb lands
  const move = e => { const R = s.offsetWidth * 0.36, x = (e.clientX - cx) / R, y = (e.clientY - cy) / R, l = Math.max(1, Math.hypot(x, y)), now = new Set(); if (x < -0.38) now.add('l'); if (x > 0.38) now.add('r'); if (y < -0.62) now.add('u'); if (y > 0.5) now.add('d'); knob.style.transform = `translate(${x / l * R * 0.7}px,${y / l * R * 0.7}px)`; for (const k of now) if (!on.has(k)) tset(k, true); for (const k of on) if (!now.has(k)) tset(k, false); on = now; };
  const end = () => { for (const k of on) tset(k, false); on = new Set(); knob.style.transform = ''; };
  s.addEventListener('pointerdown', e => { e.preventDefault(); s.setPointerCapture(e.pointerId); const r = s.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2; cx = mx + clamp(e.clientX - mx, -r.width * 0.2, r.width * 0.2); cy = my + clamp(e.clientY - my, -r.height * 0.2, r.height * 0.2); move(e); }); s.addEventListener('pointermove', e => { if (s.hasPointerCapture(e.pointerId)) move(e); }); s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
}
const TB = Object.fromEntries([...document.querySelectorAll('#touch button')].map(b => [b.dataset.k, b]));
function touchLights() { // buttons that can do something right now light up
  if (DEV[0] !== 'touch' || G.mode !== 'fight' || G.t % 6) return; const f = G.world.a, foe = G.world.b, hot = { x: f.meter >= METER || f.canBreak && foe.combo > 1, a: f.state === 'attack' && !!f.move.amp && !f.amped && f.meter >= AMP_COST, o: f.meter >= OBJ_COST && !!G.world.near(f), t: f.state === 'held' }; for (const k in hot) TB[k].classList.toggle('hot', !!hot[k]);
}
async function fullScreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } } catch (e) { /* not every browser allows it */ } }

// ---------- the size of the picture ----------
function fit() {
  const b = document.body, touch = b.classList.contains('touch'), W = innerWidth, H = innerHeight, tall = touch && H > W, k = Math.min(W / 1280, (tall ? H * 0.5 : H) / 720), d = Math.min(devicePixelRatio || 1, touch ? 2 : 3), n = clamp(Math.round(k * d * 1280), 640, touch ? 1600 : 2560); b.classList.toggle('tall', tall);
  if (cv.width !== n) { cv.width = n; cv.height = Math.round(n * 9 / 16); } cv.style.width = 1280 * k + 'px'; cv.style.height = 720 * k + 'px';
  const side = [0.86, 1, 1.16][SET.touchSize] * clamp(Math.min(tall ? W / 400 : H / 390, 1.5), 0.72, 1.5); b.style.setProperty('--z', side);
}
addEventListener('resize', fit); document.addEventListener('fullscreenchange', fit);
if (TOUCH) { FQ.v = 1.4; useTouch(); } fit();

let last = performance.now(); G.acc = 0; G.go('title');
function frame(now) {
  requestAnimationFrame(frame); pollPads(); const dt = Math.min(100, now - last); if (G.mode === 'fight') { Look.watch(now - last); if (G.cost > 9 && FQ.v > 1.2) { FQ.v = Math.max(1.2, FQ.v - 0.3); G.cost = 0; } } last = now; // slower computers get slightly simpler fighters from the next fight on
  G.acc += dt * (G.slow > 0 && G.mode !== 'pause' ? 0.35 : 1); let n = 0; while (G.acc >= TICK && n++ < 7) { G.acc -= TICK; G.tick(); } if (n >= 7) G.acc = 0; G.draw(); touchLights();
}
requestAnimationFrame(frame);
try { document.fonts.load('20px Anton'); document.fonts.load('600 20px "Barlow Condensed"'); } catch (e) { /* the page still works with system fonts */ }
