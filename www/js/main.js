import * as THREE from '../vendor/three.module.min.js';
import { U, MAT_HERO, MAT_SKY, MAT_SEA, MAT_MOTES, MAT_SPARK } from './shade.js';
import { Post } from './post.js';
import { LW, TL } from './build.js';
import { Player, SKINS } from './player.js';
import { Track, setSeed, rnd } from './track.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const query = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- save ---------- */
const KEY = 'halflight.v1', save = { best: 0, bank: 0, own: ['ember'], skin: 'ember', learned: false, mute: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };

/* ---------- stage ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0x0b2c3b);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .3, 420), post = new Post(renderer);
const still = (g, m, o) => { const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.renderOrder = o; scene.add(e); return e; };
still(new THREE.BoxGeometry(2, 2, 2), MAT_SKY, -5);
const sea = still(new THREE.PlaneGeometry(520, 300, 30, 60).rotateX(-Math.PI / 2), MAT_SEA, 0); sea.position.set(0, -16, -130);
{ const g = new THREE.BufferGeometry(), a = new Float32Array(150 * 3); for (let i = 0; i < 150; i++) a.set([(Math.random() - .5) * 22, Math.random() * 9 - 1, Math.random() * 60], i * 3); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(g, MAT_MOTES); p.frustumCulled = false; p.renderOrder = 5; scene.add(p); }
const track = new Track(scene), hero = new Player(); scene.add(hero.root, hero.scarf);

/* sparks */
const NS = 260, sp = Array.from({ length: NS }, () => ({ l: 0 })), sg = new THREE.BufferGeometry(); let si = 0;
for (const [k, n] of [['position', 3], ['aC', 4], ['aZ', 1]]) sg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(NS * n), n));
{ const p = new THREE.Points(sg, MAT_SPARK); p.frustumCulled = false; p.renderOrder = 6; scene.add(p); }
const GOLD = [1, .78, .3], MINT = [.45, 1, .85], ROSE = [1, .4, .5];
function burst(x, y, z, n, c, v = 5, size = .16) { for (let i = 0; i < n; i++) { const s = sp[si++ % NS], a = Math.random() * 6.28, b = Math.random() * 2 - .5; Object.assign(s, { x, y, z, vx: Math.cos(a) * v * Math.random(), vy: b * v * .8, vz: Math.sin(a) * v * Math.random(), l: 1, d: 1.3 + Math.random() * 1.6, c, s: size * (.5 + Math.random()) }); } }
function sparks(dt, sc) { const A = sg.attributes; sp.forEach((s, i) => { if (s.l > 0) { s.l -= dt * s.d; s.vy -= 9 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += (s.vz + sc) * dt; A.position.setXYZ(i, s.x, s.y, s.z); A.aC.setXYZW(i, ...s.c, Math.max(0, s.l)); A.aZ.setX(i, s.s); } else A.aC.setW(i, 0); }); for (const k in A) A[k].needsUpdate = true; }

/* ---------- game state ---------- */
let state = 'menu', T = 0, shake = 0, shiftFx = 0, hollow = 0, slow = 1, ripple = 9, menuT = 0, skinAt = Math.max(0, SKINS.findIndex(s => s.id === save.skin)), bot = query.has('bot');
const g = {};
function fresh(mode) {
  Object.assign(g, { D: 0, t: 0, speed: 0, lane: 1, x: 0, y: 0, vy: 0, vx: 0, air: false, slide: 0, queue: null, world: 0, since: 9, p: .05, mult: 1, chain: 0, score: 0, got: 0, inv: 0, half: 0, pull: 0, fall: 0, dead: 0, why: '', trip: 0, run: 0, streak: 0, streakT: 0, perfect: 0, hits: 0, crosses: 0 });
  track.reset(mode); U.uOld.value = U.uNew.value = 0; U.uR.value = 1e4; ripple = 9; Sound.world(0); Sound.drive(0); slow = 1;
}
const diff = () => 1 - Math.exp(-g.t / 80);

function begin(teach) {
  Sound.start(); fresh(teach || !save.learned ? 'learn' : 'run'); state = 'run'; hollow = 0;
  document.body.classList.remove('menu'); $('over').hidden = $('paused').hidden = true;
}
function menu() { state = 'menu'; fresh('menu'); hollow = 0; document.body.classList.add('menu'); $('over').hidden = $('paused').hidden = true; $('hint').classList.remove('on'); showSkin(); }
function toast(s) { const e = $('toast'); e.textContent = s; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
const buzz = n => { try { navigator.vibrate?.(n); } catch { } };

function ripplesOut() {
  U.uOld.value = U.uNew.value; U.uNew.value = g.world; ripple = 0; U.uO.value.set(g.x, g.y + .8, 0); shiftFx = 1; Sound.world(g.world);
}
const solidIn = (r, w) => r.gate === w || r.gap === w || r.cells.some((c, i) => c && c.w === w && i === g.lane);
function cross() {
  if (g.dead || g.since < .16) return;
  const old = g.world; g.world = 1 - old; const rested = Math.min(1, g.since / 3); g.since = 0; g.crosses++;
  ripplesOut(); Sound.play('shift', g.world); buzz(12); g.p = Math.max(0, g.p - .42 * rested);
  burst(g.x, g.y + .8, 0, 16, g.world ? MINT : GOLD, 6);
  const near = track.rows.find(r => solidIn(r, old) && r.s - g.D > 0 && (r.s - g.D) / Math.max(g.speed, 1) < .42), saved = g.fall > 0;
  if (saved) { g.fall = 0; g.y = 0; g.vy = 0; }
  if ((near || saved) && !g.half) {
    g.perfect++; g.p = Math.max(0, g.p - .14); g.mult = Math.min(8, g.mult + 1); slow = .35; toast(saved ? 'Caught it!' : ['Perfect', 'Threaded', 'So close'][g.perfect % 3]); Sound.play('perfect'); burst(g.x, 1, 0, 26, [1, 1, .9], 9, .2); buzz([10, 30, 25]);
  }
}
function act(a) {
  if (state !== 'run' || g.dead) return;
  if (a === 'cross') return cross();
  if (a === 'left' && g.lane > 0) { g.lane--; Sound.play('lane'); } if (a === 'right' && g.lane < 2) { g.lane++; Sound.play('lane'); }
  if (a === 'up') { if (!g.air && !g.fall) jump(); else g.queue = { a, t: .16 }; }
  if (a === 'down') { if (g.air) { g.vy = -19; g.queue = { a, t: .4 }; } else if (!g.fall) { g.slide = .62; Sound.play('slide'); } }
}
const JT = () => mix(.64, .54, diff());
function jump() { g.air = true; g.slide = 0; g.vy = 4 * 1.95 / JT(); Sound.play('jump'); burst(g.x, .1, .2, 5, g.world ? MINT : GOLD, 2, .1); }

function hit(o, r) {
  if (g.inv > 0) return; g.hits++;
  if (track.mode !== 'learn' && r.s > 300 || save.learned) g.p += .46; else g.p = Math.min(.6, g.p + .1);
  g.inv = 1.15; g.trip = .5; g.mult = 1; shake = 1; Sound.play('hit'); buzz(60);
  burst(g.x, 1.2, -.6, 34, g.world ? ROSE : GOLD, 9, .24); if (o) o.visible = false; toast('Ouch');
}
function die(why) { if (g.dead) return; g.dead = .001; g.why = why; Sound.play('end'); buzz([80, 40, 120]); }
function finish() {
  state = 'over'; const sc = Math.floor(g.score), rec = sc > save.best; save.best = Math.max(save.best, sc); save.bank += g.got; save.learned ||= g.D > 260; store();
  $('why').textContent = rec && save.best > 0 && g.D > 100 ? 'Your best run' : g.why; $('final').textContent = sc.toLocaleString();
  $('line').textContent = `${Math.floor(g.D)} m, ${g.got} glints, ${g.perfect} perfect crossing${g.perfect === 1 ? '' : 's'}`; $('over').hidden = false; $('hint').classList.remove('on');
}

/* ---------- autopilot: used for testing that every stretch can be survived ---------- */
function autopilot() {
  const v = Math.max(g.speed, 1), over = track.gap(g.D) >= 0, r = track.rows.find(q => q.s + q.len > g.D - .4 && !q.done); if (!r) return; const tta = (r.s - g.D) / v;
  const bad = r.gate >= 0 ? r.gate : r.gap; if (g.half <= 0 && bad === g.world && tta < .34 && tta > -.1) return cross();
  if (g.p > .5 && !over && tta > .8 && g.since > 2.6) return cross();
  const hard = c => c && (c.w < 0 || c.w === g.world), cost = i => { const c = r.cells[i]; return (hard(c) ? c.t === 'block' ? 99 : 1.2 : 0) + Math.abs(i - g.lane) * .5; };
  if (tta < 1 && tta > -.05) { const b = [0, 1, 2].sort((x, y) => cost(x) - cost(y))[0]; if (b !== g.lane) act(b < g.lane ? 'left' : 'right'); else if (hard(r.cells[b])) { const k = r.cells[b].t; if (k === 'bar' && tta < .27 && !g.air) act('up'); if (k === 'beam' && tta < .2 && !g.slide && !g.air) act('down'); } }
}

/* ---------- one step of the rules ---------- */
function step(dt) {
  const d = diff(), prev = g.D; g.t += track.mode === 'learn' ? 0 : dt; g.since += dt; g.run += dt;
  const top = 13.5 + 15.5 * (1 - Math.exp(-g.t / 95)), want = g.dead ? 0 : top * (g.trip > 0 ? .55 : 1); g.speed += (want - g.speed) * (1 - Math.exp(-dt * (g.dead ? 2.2 : 3.2))); g.D += g.speed * dt;
  for (const k of ['inv', 'half', 'pull', 'trip', 'slide', 'streakT']) g[k] = Math.max(0, g[k] - dt); if (!g.streakT) g.streak = 0;
  if (g.queue) { g.queue.t -= dt; if (g.queue.t <= 0) g.queue = null; }
  const tx = (g.lane - 1) * LW, ox = g.x; g.x += (tx - g.x) * (1 - Math.exp(-dt * 15)); g.vx = (g.x - ox) / Math.max(dt, .001);
  const G = 8 * 1.95 / JT() ** 2;
  if (g.air) { g.vy -= G * dt; g.y += g.vy * dt; if (g.y <= 0) { g.y = 0; g.air = false; g.vy = 0; burst(g.x, .08, .2, 4, g.world ? MINT : GOLD, 2, .1); if (g.queue) { const a = g.queue.a; g.queue = null; act(a); } } }
  if (!g.air && !g.dead && !g.half) {
    const missing = track.gap(g.D - .35) === g.world && track.gap(g.D + .35) === g.world;
    if (missing) { if (!g.fall) g.vy = 0; g.fall += dt; g.vy -= 30 * dt; g.y += g.vy * dt; if (track.mode === 'learn' && g.y < -.5) cross(); else if (g.y < -1.4) die('You fell between worlds'); } else if (g.fall) { if (g.y < -.6) die('You fell between worlds'); else { g.fall = 0; g.y = 0; g.vy = 0; } }
  }
  if (g.dead) { g.dead += dt; if (g.fall) { g.vy -= 30 * dt; g.y += g.vy * dt; } if (g.dead > 1.5) return finish(); }
  else {
    if (track.mode !== 'learn' && !g.half) g.p += dt * (.066 + d * .038); g.p = clamp(g.p, 0, 1.2); if (g.p >= 1) die('The Hollow caught you');
    g.score += (g.D - prev) * g.mult;
    for (const r of track.rows) {
      if (g.D < r.s - .75 || prev > r.s + .7) continue;
      if (r.gate === g.world && !g.half && !r.hit) { r.hit = true; hit(r.mesh[0], r); }
      r.cells.forEach((c, i) => { if (!c || c.hit || c.w >= 0 && (c.w !== g.world || g.half) || Math.abs(g.x - (i - 1) * LW) > .92) return; if (Math.abs(g.D - r.s) > (c.t === 'block' ? .7 : .4) + g.speed * dt) return;
        if (c.t === 'bar' ? g.y < .72 : c.t === 'beam' ? !(g.slide > 0) : g.y < 2.6) { c.hit = true; hit(c.mesh, r); } });
    }
    for (const o of track.orbs) if (!o.got && Math.abs(o.s - g.D) < 1 && Math.abs(o.x - g.x) < 1.3 && g.y < 2) { o.got = true; Sound.play('orb'); burst(g.x, 1.3, -.4, 30, MINT, 8, .2); buzz(20);
      if (o.key === 'orbHalf') { g.half = 7; toast('Both worlds'); } if (o.key === 'orbPull') { g.pull = 9; toast('Lodestone'); } if (o.key === 'orbHush') { g.p = 0; toast('The Hollow sleeps'); } }
  }
  for (const q of track.glints) { const mine = q.w < 0 || q.w === g.world || g.half > 0; if (!mine) continue; const dz = q.s - g.D;
    if (g.pull && dz < 13 && dz > -3) { const e = 1 - Math.exp(-dt * 9); q.x += (g.x - q.x) * e; q.y += (g.y + .9 - q.y) * e; q.s -= Math.max(0, dz) * e * .5; }
    if (Math.abs(dz) < .8 && Math.abs(q.x - g.x) < .95 && Math.abs(q.y - g.y - .8) < 1.05) { q.got = true; g.got++; g.score += 5 * g.mult; Sound.play('glint', g.streak++); g.streakT = .7; burst(q.x, q.y, -dz, 5, g.world ? MINT : GOLD, 3, .13); } }
}

/* ---------- drawing ---------- */
let W = 0, H = 0, quality = 1;
function size() {
  W = innerWidth; H = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2) * quality, cap = Math.min(1, 1900 / (Math.max(W, H) * dpr)), k = dpr * cap;
  renderer.setPixelRatio(1); renderer.setSize(Math.round(W * k), Math.round(H * k), false); post.size(Math.round(W * k), Math.round(H * k));
  cam.aspect = W / H; MAT_MOTES.uniforms.uPx.value = MAT_SPARK.uniforms.uPx.value = H * k;
}
addEventListener('resize', size); size();
const cp = new THREE.Vector3(), cl = new THREE.Vector3(), dayL = new THREE.Vector3(.56, .74, .37).normalize(), nightL = new THREE.Vector3(-.5, .8, .33).normalize(); let first = true, wl = 0;

function show(dt) {
  T += dt; const idle = state === 'menu', wide = cam.aspect > 1;
  if (idle) { menuT += dt; if (menuT > 5) { menuT = 0; g.world = 1 - g.world; ripplesOut(); } }
  ripple += dt; U.uR.value = ripple > .95 ? 1e4 : 1 + ripple * 60 + ripple * ripple * 230; if (ripple > .95) U.uOld.value = U.uNew.value; U.uO.value.z += g.speed * dt;
  U.uT.value = T % 1000; U.uScroll.value = g.D; U.uHalf.value = g.half > 0 && (g.half > 1.2 || Math.sin(g.half * 24) > -.3) ? 1 : 0;
  U.uBend.value.x = idle ? 0 : Math.sin(g.D * .0042) * .00075; wl += (g.world - wl) * (1 - Math.exp(-dt * 8)); U.uL.value.lerpVectors(dayL, nightL, wl).normalize();
  track.update(g.D, dt, T, Math.max(g.speed, 13), diff());
  hero.root.position.set(g.x, Math.max(g.y, -30), 0); const face = idle ? Math.PI - .38 + Math.sin(T * .5) * .08 : 0; hero.root.rotation.y += (face - hero.root.rotation.y) * (first ? 1 : 1 - Math.exp(-dt * 9));
  hero.pose(dt, { idle, run: !idle, air: g.air || g.fall > 0, vy: g.vy, slide: g.slide > 0, speed: g.speed, vx: g.vx }); hero.flow(dt, g.speed, idle);
  hero.root.visible = hero.scarf.visible = !(g.inv > 0 && !g.dead && Math.sin(T * 46) > .35); MAT_HERO.uniforms.uFlash.value = Math.max(0, shiftFx - .72) * 2;
  if (!idle && !g.air && g.speed > 5 && Math.random() < dt * 14) burst(g.x + (Math.random() - .5) * .3, .06, .3, 1, g.world ? MINT : [1, .85, .6], 1.4, .09);
  sparks(dt, g.speed);
  shake = Math.max(0, shake - dt * 2.6); shiftFx = Math.max(0, shiftFx - dt * 2.2); const f = clamp((g.speed - 13) / 16, 0, 1);
  if (idle) { cp.set(wide ? 0 : .1, 1.25, wide ? 4.6 : 4.9); cl.set(0, wide ? 1.05 : .92, 0); } else { cp.set(g.x * .72, (wide ? 3.5 : 4.0) + g.y * .28, wide ? 6.2 : 6.9); cl.set(g.x * .80, 1.35 + g.y * .3, -7); }
  const e = first ? 1 : 1 - Math.exp(-dt * (idle || g.run < 1.2 ? 4.2 : 11)); cam.position.lerp(cp, e); (cam.look ??= cl.clone()).lerp(cl, e);
  const base = idle ? (wide ? 36 : 44) : (wide ? 52 : 63) + f * 9 - shiftFx * 4; cam.fov += (base - cam.fov) * e; cam.updateProjectionMatrix();
  const s = calm ? 0 : shake * shake * .28, px = cam.position.x, py = cam.position.y; cam.position.x += Math.sin(T * 61) * s; cam.position.y += Math.cos(T * 53) * s; cam.lookAt(cam.look); cam.rotateZ(calm ? 0 : -g.vx * .0016);
  U.uCam.value.copy(cam.position); const F = post.fin.uniforms, tgt = g.dead ? (g.fall ? .9 : 1.05) + g.dead * .75 : g.p; hollow += (tgt - hollow) * (1 - Math.exp(-dt * 5)); F.uHollow.value = idle ? 0 : hollow; F.uShift.value = calm ? 0 : shiftFx; F.uFast.value = calm ? 0 : f * .5 + shiftFx * .5; F.uT.value = T % 1000;
  post.render(scene, cam); cam.position.x = px; cam.position.y = py; first = false;
}

const text = {}; const put = (id, v) => { if (text[id] !== v) { text[id] = v; $(id).textContent = v; } };
let lidAt = -1;
function hud() {
  put('score', Math.floor(g.score).toLocaleString()); put('got', String(g.got)); $('mult').hidden = g.mult < 2; put('mult', '×' + g.mult);
  $('bHalf').hidden = !g.half; $('bPull').hidden = !g.pull; $('bHalf').lastChild.style.transform = `scaleX(${g.half / 7})`; $('bPull').lastChild.style.transform = `scaleX(${g.pull / 9})`;
  const o = Math.round(clamp(g.p, 0, 1) * 40) / 40; if (o !== lidAt) { lidAt = o; const h = o * 30, p = `M6 32Q60 ${32 - h * 1.75} 114 32Q60 ${32 + h * 1.75} 6 32Z`; $('lid').setAttribute('d', p); $('rim').setAttribute('d', p); $('iris').style.clipPath = `path('${p}')`; $('pupil').setAttribute('rx', String(6 - o * 3)); $('eye').classList.toggle('hot', o > .7); }
  const n = track.rows.find(r => r.s + r.len > g.D), h = n?.hint && n.s - g.D < 32 ? n.hint : track.step > 6 && g.D < 330 && g.D > 262 ? 'Stay in one world too long and the Hollow wakes. Cross to calm it' : '';
  if (h) put('hint', h); $('hint').classList.toggle('on', !!h);
}

let last = 0, acc = 0, cnt = 0, warm = 0;
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000 || .016); const raw = now - last; last = now; if (document.hidden) return;
  if (state === 'paused') return; if (state === 'over') { g.speed *= .95; }
  slow += (1 - slow) * (1 - Math.exp(-dt * 5)); const sdt = dt * slow;
  if (state === 'run') { if (bot) autopilot(); const n = Math.ceil(sdt / .017); for (let i = 0; i < n && state === 'run'; i++) step(sdt / n); if (state === 'run') hud(); Sound.drive(diff()); }
  show(state === 'run' ? sdt : dt);
  // drop the resolution if this phone cannot hold about 55 frames a second
  if (raw < 200) { acc += raw; if (++cnt === 70) { const ms = acc / cnt; stats.ms = ms; if (warm++ > 0 && ms > 18.2 && quality > .5) { quality *= ms > 26 ? .75 : .87; size(); } acc = cnt = 0; } }
}

/* ---------- controls ---------- */
let from = null;
addEventListener('pointerdown', e => { if (e.target.closest('button') || state !== 'run') return; from = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), used: false }; });
addEventListener('pointermove', e => { if (!from || e.pointerId !== from.id) return; const x = e.clientX - from.x, y = e.clientY - from.y; if (Math.max(Math.abs(x), Math.abs(y)) < 26) return; if (from.used && from.used === (Math.abs(x) > Math.abs(y) ? Math.sign(x) + 'x' : Math.sign(y) + 'y')) { from.x = e.clientX; from.y = e.clientY; return; }
  const h = Math.abs(x) > Math.abs(y); act(h ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up'); from.used = h ? Math.sign(x) + 'x' : Math.sign(y) + 'y'; from.x = e.clientX; from.y = e.clientY; });
addEventListener('pointerup', e => { if (from && e.pointerId === from.id) { if (!from.used && performance.now() - from.t < 400) act('cross'); from = null; } });
addEventListener('pointercancel', () => { from = null; }); addEventListener('contextmenu', e => e.preventDefault());
const keys = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'cross', Shift: 'cross' };
addEventListener('keydown', e => { if (e.repeat) return; if (e.key === 'Escape' || e.key === 'p') return state === 'run' ? pause() : state === 'paused' && resume(); if (state === 'run') { const a = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (a) { e.preventDefault(); act(a); } } else if (e.key === 'Enter' && e.target === document.body) { if (state === 'menu') $('play').click(); if (state === 'over') $('again').click(); } });
function pause() { if (state !== 'run' || g.dead) return; state = 'paused'; $('paused').hidden = false; Sound.pause(true); }
function resume() { state = 'run'; $('paused').hidden = true; Sound.pause(false); last = performance.now(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.pause(true); } else if (state !== 'paused') Sound.pause(false); });

function showSkin() {
  const s = SKINS[skinAt], own = save.own.includes(s.id); hero.dress(s); $('skName').textContent = s.name; const b = $('play'); b.className = 'big' + (own ? '' : save.bank >= s.cost ? ' buy' : ' poor'); b.textContent = own ? 'Run' : save.bank >= s.cost ? 'Unlock' : 'Locked';
  $('skInfo').textContent = own ? 'Yours' : `${s.cost.toLocaleString()} glints`; $('best').textContent = save.best ? `Best run ${save.best.toLocaleString()}` : 'Swipe to run. Tap to cross between worlds'; $('bank').textContent = save.bank.toLocaleString(); $('mute').textContent = save.mute ? 'Sound off' : 'Sound on';
}
const turn = d => { Sound.start(); Sound.play('ui'); skinAt = (skinAt + d + SKINS.length) % SKINS.length; showSkin(); };
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
$('play').onclick = () => { const s = SKINS[skinAt]; if (!save.own.includes(s.id)) { Sound.start(); if (save.bank < s.cost) return Sound.play('ui'); save.bank -= s.cost; save.own.push(s.id); save.skin = s.id; store(); Sound.play('orb'); burst(0, 1, .5, 40, GOLD, 6, .15); return showSkin(); } save.skin = s.id; store(); begin(); };
$('learn').onclick = () => begin(true); $('again').onclick = () => begin(); $('home').onclick = $('quit').onclick = () => { Sound.pause(false); menu(); }; $('pause').onclick = pause; $('resume').onclick = resume;
$('mute').onclick = () => { save.mute = !save.mute; Sound.mute(save.mute); store(); showSkin(); };

/* ---------- go ---------- */
const stats = { ms: 0 };
if (query.has('seed')) setSeed(+query.get('seed')); Sound.mute(save.mute); fresh('menu'); showSkin();
window.halflight = { g, stats, track, renderer, begin, menu, act, save, quality: () => quality, size: () => [renderer.domElement.width, renderer.domElement.height], state: () => state, setBot: b => { bot = b; }, setSeed,
  // run the rules with no drawing, as fast as possible
  simulate(seed, seconds) { save.learned = true; setSeed(seed); fresh('run'); state = 'run'; const dt = 1 / 60; let t = 0; for (; t < seconds && state === 'run'; t += dt) { autopilot(); step(dt); track.update(g.D, dt, t, Math.max(g.speed, 13), diff()); } const o = { seed, t: +t.toFixed(1), D: g.D | 0, hits: g.hits, perfect: g.perfect, crosses: g.crosses, got: g.got, score: g.score | 0, end: state === 'run' ? 'alive' : g.why }; menu(); return o; } };
if (query.has('run')) { save.learned = true; begin(); }
requestAnimationFrame(t => { last = t; frame(t); $('load').classList.add('off'); });
