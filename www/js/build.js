// Every model in the game, made from code. A colour is 'top|bottom', once for day and once for night.
import * as THREE from '../vendor/three.module.min.js';

const col = {}; const rgb = h => col[h] ??= [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const R = (a, b) => a + Math.random() * (b - a);

export class Build {
  constructor() { this.P = []; this.N = []; this.D = []; this.C = []; this.G = []; this.O = []; }
  // o: 0 both worlds, 1 day only, 2 night only, 3/4 the same but seen as a ghost from the other world
  add(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], d = '#ffffff', n = d, g = [0, 0], o = 0, sway = 0, flat = false } = {}) {
    let G = geo.index ? geo.toNonIndexed() : geo.clone();
    G.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    if (flat) G.computeVertexNormals();
    G.computeBoundingBox(); const y0 = G.boundingBox.min.y, h = G.boundingBox.max.y - y0 || 1;
    const [d1, d0 = d1] = d.split('|').map(rgb), [n1, n0 = n1] = n.split('|').map(rgb), a = G.attributes.position, q = G.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      const t = (a.getY(i) - y0) / h;
      this.P.push(a.getX(i), a.getY(i), a.getZ(i)); this.N.push(q.getX(i), q.getY(i), q.getZ(i));
      for (let k = 0; k < 3; k++) { this.D.push(d0[k] + (d1[k] - d0[k]) * t); this.C.push(n0[k] + (n1[k] - n0[k]) * t); }
      this.G.push(g[0], g[1], sway * t); this.O.push(o);
    }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    f('position', this.P, 3); f('normal', this.N, 3); f('cD', this.D, 3); f('cN', this.C, 3); f('aG', this.G, 3); f('aO', this.O, 1);
    return g;
  }
}

// primitives
const memo = {}; const M = (k, f) => memo[k] ??= f();
export const ball = (w = 16, h = 11) => M('b' + w + h, () => new THREE.SphereGeometry(1, w, h));
export const cyl = (a, b, h, n = 12) => M(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
export const cone = (r, h, n = 12) => cyl(0, r, h, n);
export const tor = (r, t, a = Math.PI * 2) => M(`t${r},${t},${a}`, () => new THREE.TorusGeometry(r, t, 8, 28, a));
export const caps = (r, l) => M(`k${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 5, 12));
export const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
export const rock = (r, d = 1) => { const g = new THREE.IcosahedronGeometry(r, d), a = g.attributes.position, m = {};
  for (let i = 0; i < a.count; i++) { const k = [a.getX(i), a.getY(i), a.getZ(i)].map(v => v.toFixed(2)).join(); const f = m[k] ??= R(.82, 1.14); a.setXYZ(i, a.getX(i) * f, a.getY(i) * f, a.getZ(i) * f); } g.computeVertexNormals(); return g; };
export const box = (w, h, d, r = .06) => M(`x${w},${h},${d},${r}`, () => {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3), a = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  const f = (u, s) => Math.abs(u) > .9 ? Math.sign(u) * s / 2 : Math.sign(u) * (s / 2 - r);
  for (let i = 0; i < a.count; i++) {
    const p = [f(a.getX(i), w), f(a.getY(i), h), f(a.getZ(i), d)], c = [w, h, d].map((s, k) => Math.max(-(s / 2 - r), Math.min(s / 2 - r, p[k])));
    v.set(p[0] - c[0], p[1] - c[1], p[2] - c[2]).normalize(); a.setXYZ(i, c[0] + v.x * r, c[1] + v.y * r, c[2] + v.z * r); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
});

export const LW = 2.25, TL = 6;
const SAND = '#f0b98d', SLATE = '#2c6470';

/* ---------- the bridge ---------- */
function slab(b, d, n, o, g = [0, 0]) {
  for (let l = -1; l <= 1; l++) for (let k = 0; k < 3; k++) {
    const t = (l + k * 2 + 4) % 3;
    b.add(box(LW - .07, .5, TL / 3 - .06, .07), { p: [l * LW, -.25, -TL / 2 + (k + .5) * TL / 3], d: d[t], n: n[t], o, g });
  }
}
export const tiles = [
  (() => { const b = new Build(); slab(b, ['#f7cfa4', '#f0c095', '#fad8b2'], ['#2f6d78', '#28626e', '#357783'], 0);
    for (const s of [-1, 1]) {
      b.add(box(.42, .62, TL - .05, .1), { p: [s * 3.62, -.12, 0], d: '#e5876a|#b9574f', n: '#418a92|#1c4855' });
      b.add(box(.3, .9, .3, .07), { p: [s * 3.62, .5, 0], d: '#d9705a|#a8484a', n: '#357783|#163e4b' });
      b.add(ball(10, 8), { p: [s * 3.62, 1.12, 0], s: [.17, .2, .17], d: '#ffd98a', n: '#ffc4a0', g: [.3, 1.9] });
      b.add(box(.9, 1.1, TL * .9, .2), { p: [s * 2.6, -1, 0], d: '#d58a6c|#9c5158', n: '#22535f|#0f3340' });
      b.add(box(.05, .015, TL, .005), { p: [s * LW / 2, .004, 0], d: '#e8a57c', n: '#7ff0d6', g: [0, 1.25] });
    }
    return b.done(); })(),
  (() => { const b = new Build(); // rope bridge, day only
    for (let k = 0; k < 8; k++) b.add(box(6.9, .2, .6, .07), { p: [R(-.08, .08), -.12, -TL / 2 + (k + .5) * TL / 8], r: [0, R(-.02, .02), 0], d: ['#d98f5c', '#c97b4e', '#e5a068'][k % 3], o: 3 });
    for (const s of [-1, 1]) { b.add(box(.14, .14, TL, .05), { p: [s * 3.5, .85, 0], d: '#c8473f', o: 3 }); for (const z of [-2, 0, 2]) b.add(box(.12, 1, .12, .04), { p: [s * 3.5, .4, z], d: '#a8484a', o: 3 }); }
    return b.done(); })(),
  (() => { const b = new Build(); // light bridge, night only
    for (let l = -1; l <= 1; l++) for (let k = 0; k < 4; k++) b.add(cyl(.72, .6, .2, 6), { p: [l * LW + (k % 2 ? .3 : -.3), -.12, -TL / 2 + (k + .5) * TL / 4], r: [0, .5, 0], s: [1.35, 1, 1], d: '#5fe0cc', n: ['#5fe6cf|#1f8f96', '#8bf5e0|#2aa0a2', '#46cfc4|#1c808c'][(k + l + 1) % 3], o: 4, g: [0, .75], flat: true });
    for (const s of [-1, 1]) b.add(box(.1, .1, TL, .04), { p: [s * 3.4, .1, 0], d: '#fff', n: '#a8fff0', o: 4, g: [0, 1.6] });
    return b.done(); })(),
];
export const pier = (() => { const b = new Build();
  b.add(cyl(1.5, 2.1, 26, 10), { p: [0, -14.4, 0], d: '#d58a6c|#8a4a5c', n: '#22535f|#0a2836' });
  b.add(cyl(3, 1.6, 1.8, 10), { p: [0, -2.2, 0], d: '#e5987a|#b5655c', n: '#2b6470|#153f4c' });
  b.add(tor(1.75, .22), { p: [0, -6, 0], r: [Math.PI / 2, 0, 0], d: '#ffd98a', n: '#7ff0d6', g: [0, 1.1] });
  return b.done(); })();

/* ---------- things in the way ---------- */
function totem(b, d, n, o, eye) {
  const c = (i) => ({ d: d[i], n: n[i], o });
  b.add(box(1.7, .5, 1.1, .1), { p: [0, .25, 0], ...c(2) });
  b.add(box(1.45, 1.15, .95, .2), { p: [0, 1.05, 0], ...c(0) });
  b.add(box(1.6, 1.15, 1.05, .22), { p: [0, 2.18, 0], ...c(1) });
  b.add(cone(.95, .8, 4), { p: [0, 3.1, 0], r: [0, Math.PI / 4, 0], ...c(2), flat: true });
  for (const [y, s] of [[1.12, .85], [2.28, 1]]) {
    for (const x of [-.36, .36]) { b.add(ball(12, 8), { p: [x * s, y, .5], s: [.2 * s, .2 * s, .1], d: '#fff3d6', n: eye, g: [.1, 1.9], o }); b.add(ball(8, 6), { p: [x * s, y - .02, .59], s: [.09, .1, .05], d: '#5a2338', n: '#12222e', o }); }
    b.add(cone(.12, .3, 6), { p: [0, y - .16, .56], r: [Math.PI, 0, 0], ...c(2), o });
    b.add(box(.72 * s, .09, .1, .03), { p: [0, y - .4, .5], d: '#7c2f43', n: '#0e2a36', o });
  }
  for (const s of [-1, 1]) b.add(cone(.24, .8, 5), { p: [s * .92, 2.5, 0], r: [0, 0, -s * 1.0], ...c(2), o, flat: true });
  return b;
}
const G = {};
G.block = totem(new Build(), ['#e8694f|#bf4147', '#f4a24e|#d96a43', '#8f3350|#6d2744'], ['#2f7f8c|#17505f', '#3f98a0|#1d6070', '#1a4a5c|#0e3040'], 0, '#ffb09a').done();
G.block0 = totem(new Build(), ['#e23f45|#b32743', '#ff7d3c|#e0493f', '#7d1f45|#5d1738'], ['#fff', '#fff', '#fff'], 3, '#fff').done();
G.block1 = (() => { const b = new Build(); // crystal cluster
  for (const [x, h, r, t] of [[0, 3.3, .5, 0], [-.55, 2.2, .36, .22], [.55, 2.5, .38, -.2], [-.2, 1.5, .3, .1], [.3, 1.3, .3, -.3]])
    b.add(cyl(r * .55, r, h, 6), { p: [x, h / 2 - .1, R(-.2, .3)], r: [.05, x, t], d: '#ff7fb0', n: '#ff9cc4|#a3246c', o: 4, g: [0, .55], flat: true }).add(cone(r * .55, .5, 6), { p: [x - t * h * .95, h + .12, .1], r: [0, x, t], d: '#ff7fb0', n: '#ffd0e2', o: 4, g: [0, 1.4], flat: true });
  return b.done(); })();
G.bar = (() => { const b = new Build(); // jump
  for (const s of [-.85, .85]) b.add(box(.3, 1, .4, .08), { p: [s, .48, 0], d: '#8f3350|#6d2744', n: '#1a4a5c|#0e3040' });
  b.add(box(1.9, .34, .3, .1), { p: [0, .66, 0], d: '#ffd45e|#f4a24e', n: '#46b3b0|#24747f' });
  b.add(box(1.6, .16, .2, .05), { p: [0, .26, 0], d: '#e8694f', n: '#2f7f8c' });
  for (let i = 0; i < 5; i++) b.add(ball(8, 6), { p: [-.7 + i * .35, .88, R(-.05, .08)], s: [.15, .11, .15], d: ['#ff6f7d', '#fff1dc'][i % 2], n: ['#ff8fb4', '#9ffbe6'][i % 2], g: [.15, 1.4] });
  return b.done(); })();
G.beam = (() => { const b = new Build(); // slide
  for (const s of [-1.02, 1.02]) { b.add(cyl(.1, .14, 3.1, 8), { p: [s, 1.55, 0], d: '#8f3350|#6d2744', n: '#1a4a5c|#0e3040' }); b.add(ball(8, 6), { p: [s, 3.16, 0], s: [.18, .18, .18], d: '#ffd45e', n: '#ffc4a0', g: [.2, 1.8] }); }
  b.add(box(2.3, .3, .34, .1), { p: [0, 2.85, 0], d: '#f4a24e|#d96a43', n: '#3f98a0|#1d6070' });
  for (let i = 0; i < 6; i++) { const L = 1.42 + (i % 2) * .1; b.add(box(.33, L, .1, .04), { p: [-.86 + i * .344, 2.72 - L / 2, 0], d: ['#2ba7a7|#1b7f8c', '#fff1dc|#f5d2b0'][i % 2], n: ['#e2557f|#8c2560', '#ffd1b8|#d9738a'][i % 2], g: [0, .3], sway: 0 }); }
  b.add(box(2.1, .1, .16, .04), { p: [0, 1.3, 0], d: '#ffd45e', n: '#a8fff0', g: [.2, 1.6] });
  return b.done(); })();

function frame(b, d, n) {
  for (const s of [-1, 1]) {
    b.add(box(.9, 5.6, 1.3, .16), { p: [s * 4.05, 2.5, 0], d, n });
    b.add(box(1.15, .6, 1.55, .12), { p: [s * 4.05, 5.2, 0], d: '#ffd45e|#f0a648', n: '#5fd6c8|#2a8f94' });
    b.add(ball(12, 9), { p: [s * 4.05, 5.95, 0], s: [.42, .46, .42], d: '#fff1dc', n: '#ffc4a0', g: [.2, 1.9] });
  }
}
G.gate0 = (() => { const b = new Build(); frame(b, '#e5876a|#a8484a', '#357783|#143a48'); // great doors, shut by day
  for (const s of [-1, 1]) {
    b.add(box(3.5, 4.6, .5, .12), { p: [s * 1.78, 2.3, 0], d: '#e23f45|#a01f42', o: 3 });
    for (const y of [.7, 2.3, 3.9]) b.add(box(3.4, .3, .62, .08), { p: [s * 1.78, y, 0], d: '#ffb648|#e57f35', o: 3 });
    for (const x of [.7, 2.9]) for (const y of [1.5, 3.1]) b.add(ball(10, 7), { p: [s * x, y, .27], s: [.17, .17, .12], d: '#ffe39a', o: 3 });
  }
  b.add(cyl(1.05, 1.05, .3, 28), { p: [0, 2.35, .3], r: [Math.PI / 2, 0, 0], d: '#ffd45e', o: 3 });
  b.add(cyl(.72, .72, .36, 28), { p: [0, 2.35, .32], r: [Math.PI / 2, 0, 0], d: '#fff1c8', o: 3, g: [.6, 0] });
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.add(cone(.16, .5, 4), { p: [Math.cos(a) * 1.32, 2.35 + Math.sin(a) * 1.32, .3], r: [0, 0, a - Math.PI / 2], d: '#ffd45e', o: 3 }); }
  return b.done(); })();
G.gate1 = (() => { const b = new Build(); frame(b, '#e5876a|#a8484a', '#357783|#143a48'); // crystal wall, grown shut by night
  for (let i = 0; i < 13; i++) { const x = -3.3 + i * .55, h = 3.4 + Math.sin(i * 2.4) * 1.1, t = Math.sin(i * 1.7) * .16;
    b.add(cyl(.22, .44, h, 6), { p: [x, h / 2, Math.sin(i * 3.1) * .22], r: [0, i, t], d: '#fff', n: '#ff9cc4|#8f1f66', o: 4, g: [0, .5], flat: true });
    b.add(cone(.22, .55, 6), { p: [x - t * h * .5, h + .24, Math.sin(i * 3.1) * .22], r: [0, i, t], d: '#fff', n: '#ffd9e8', o: 4, g: [0, 1.5], flat: true }); }
  b.add(tor(.85, .2, Math.PI * 1.35), { p: [0, 2.5, .62], r: [0, 0, -2.2], d: '#fff', n: '#fff0dc', o: 4, g: [0, 1.9] });
  return b.done(); })();

/* ---------- things to pick up ---------- */
G.sun = (() => { const b = new Build(); b.add(cyl(.25, .25, .1, 20), { r: [Math.PI / 2, 0, 0], d: '#ffe27a', o: 3, g: [1.45, 0] });
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.add(cone(.09, .18, 4), { p: [Math.cos(a) * .37, Math.sin(a) * .37, 0], r: [0, 0, a - Math.PI / 2], d: '#ff9f3a', o: 3, g: [1.1, 0] }); } return b.done(); })();
G.moon = (() => { const b = new Build(); const s = new THREE.Shape(); s.absarc(0, 0, .4, .9, Math.PI * 2 - .9, false); s.absarc(.2, 0, .31, Math.PI * 2 - 1.55, 1.55, true);
  b.add(new THREE.ExtrudeGeometry(s, { depth: .08, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 16 }), { p: [.08, 0, -.04], n: '#9dfbe8', o: 4, g: [0, 1.5] }); return b.done(); })();
const orb = (core) => { const b = new Build(); core(b); for (const r of [[0, 0, 0], [Math.PI / 2, 0, 0]]) b.add(tor(.72, .035), { r, d: '#fff6df', n: '#d6fff6', g: [1.2, 1.6] }); return b.done(); };
G.orbHalf = orb(b => { b.add(M('hs', () => new THREE.SphereGeometry(.45, 16, 12, 0, Math.PI)), { d: '#ffd45e', n: '#ffd45e', g: [1.3, 1.5] }); b.add(M('hs', 0), { r: [0, Math.PI, 0], d: '#2aa0b4', n: '#7ff0d6', g: [1, 1.5] }); });
G.orbPull = orb(b => { b.add(tor(.3, .12, Math.PI), { p: [0, 0, 0], d: '#ff5a5f', n: '#ff8fa0', g: [.7, 1.3] }); for (const s of [-1, 1]) b.add(cyl(.12, .12, .28, 12), { p: [s * .3, -.13, 0], d: '#fff6df', n: '#fff6df', g: [.8, 1.4] }); });
G.orbHush = orb(b => { b.add(lathe([[.0, .3], [.14, .28], [.22, .1], [.26, -.12], [.38, -.24], [.36, -.28], [0, -.24]]), { d: '#ffe9b8|#ffb648', n: '#fff0dc|#ffc4a0', g: [.6, 1.3] }); b.add(ball(8, 6), { p: [0, -.32, 0], s: [.1, .1, .1], d: '#e8694f' }); });
export const GEO = G;

/* ---------- scenery: every thing has a twin in the other world ---------- */
function island(seed) {
  const b = new Build(), r = 5 + seed * 1.6;
  b.add(rock(1, 2), { p: [0, -2.4, 0], s: [r, 3, r * .86], d: '#e9a07c|#9a5566', n: '#2a6873|#0c2f3e' });
  b.add(cone(r * .8, 9, 9), { p: [0, -7.2, 0], r: [Math.PI, .4, 0], d: '#c67a68|#7c4560', n: '#1d5260|#08202e', flat: true });
  b.add(ball(20, 10), { p: [0, -.55, 0], s: [r * .97, 1.05, r * .84], d: '#f7c65b|#e58b4a', n: '#2d8a86|#17545e' });
  for (let i = 0; i < 6 + seed * 2; i++) {
    const a = i * 2.4 + seed, q = r * R(.3, .74), x = Math.cos(a) * q, z = Math.sin(a) * q * .8, h = R(1.6, 3.4);
    b.add(cyl(.1, .2, h, 6), { p: [x, h / 2, z], d: '#8f4a4e', n: '#174552' });
    const [c1, c2] = [['#ff7a5c|#d8434d', '#ff8fa8|#c93f78'], ['#ffb03f|#e8703c', '#6ff0d2|#1f8f96'], ['#fff0d8|#f5b7a0', '#b9a8ff|#5a54b8']][i % 3];
    for (const [ox, oy, s] of [[0, 0, 1], [.62, -.35, .68], [-.55, -.25, .72]]) b.add(rock(1, 2), { p: [x + ox * h * .4, h + .3 + oy, z + ox * .2], s: [s * h * .42, s * h * .34, s * h * .42], d: c1, n: c2, g: [0, .5], sway: .05 });
  }
  if (seed < 3) { // pagoda
    const f = 2 + seed; let y = 0;
    for (let i = 0; i < f; i++) { const w = 2.3 - i * .42;
      b.add(box(w, 1.5, w, .08), { p: [0, y + .75, 0], d: '#fff1dc|#f3c9a4', n: '#1f5a68|#123f4e' });
      for (const s of [-1, 1]) b.add(box(w * .22, .7, w + .04, .04), { p: [s * w * .24, y + .75, 0], d: '#c25a50', n: '#ffcf9a', g: [0, 1.7] });
      b.add(cyl(w * .38, w * 1.02, .75, 4), { p: [0, y + 1.82, 0], r: [0, Math.PI / 4, 0], d: '#d8434d|#a52a47', n: '#2f98a0|#17606e', flat: true }); y += 2.1; }
    b.add(cone(.16, 1.4, 6), { p: [0, y + .7, 0], d: '#ffd45e', n: '#a8fff0', g: [0, 1.5] });
  }
  return b.done();
}
function spire() { const b = new Build();
  for (const [x, z, h, r] of [[0, 0, 26, 3], [3.4, 1, 17, 2.2], [-3, 1.6, 13, 1.9]]) {
    b.add(cyl(r * .5, r, h, 7), { p: [x, h / 2 - 15, z], r: [0, x, 0], d: '#f0a98a|#8a4a62', n: '#24606c|#07202e', flat: true });
    b.add(ball(12, 8), { p: [x, h - 15, z], s: [r * .66, .7, r * .66], d: '#f7c65b', n: '#3fb0a4', g: [0, .5] });
  } return b.done(); }
function flyer() { const b = new Build(); // hot-air balloon / lantern jellyfish
  const seg = 10, body = lathe([[.05, 2.1], [.9, 1.95], [1.7, 1.2], [1.9, .3], [1.6, -.6], [.9, -1.5], [.5, -1.9]], 20);
  b.add(body, { d: '#ff6f5e|#ffd45e', o: 1 });
  for (let i = 0; i < seg; i += 2) b.add(lathe([[.06, 2.13], [.93, 1.97], [1.74, 1.2], [1.94, .3], [1.64, -.6], [.94, -1.5]], 20).clone().applyMatrix4(new THREE.Matrix4()), { s: [.12, 1, 1], r: [0, i * Math.PI / seg, 0], d: '#fff1dc', o: 1 });
  b.add(box(.8, .6, .8, .1), { p: [0, -3.1, 0], d: '#a8584a|#7c3a44', o: 1 });
  for (const x of [-.36, .36]) for (const z of [-.36, .36]) b.add(cyl(.02, .02, 1.1, 4), { p: [x, -2.3, z], d: '#7c3a44', o: 1 });
  b.add(lathe([[.05, 2], [1, 1.8], [1.8, 1], [2, .1], [1.75, -.35], [1.2, 0], [0, .5]], 22), { n: '#ffc0cf|#d2437f', o: 2, g: [0, .75] });
  b.add(ball(12, 8), { p: [0, .7, 0], s: [.7, .6, .7], n: '#fff0dc', o: 2, g: [0, 2] });
  for (let i = 0; i < 9; i++) { const a = i * .7, L = 2.4 + (i % 3) * .9; b.add(cyl(.09, .02, L, 5), { p: [Math.cos(a) * 1.1, -L / 2 - .1, Math.sin(a) * 1.1], n: '#ff9cc0|#7a2a78', o: 2, g: [0, .9] }); }
  return b.done(); }
function swimmer() { const b = new Build(); // sailing boat / whale
  b.add(M('hull', () => { const g = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); return g; }), { p: [0, 0, 0], s: [1.6, 1.7, 5], d: '#c8473f|#7d1f45', o: 1 });
  b.add(cyl(1, 1, .16, 24), { p: [0, .05, 0], s: [1.62, 1, 5.05], d: '#ffd9a8', o: 1 });
  b.add(cyl(.1, .13, 7.4, 8), { p: [0, 3.6, .4], d: '#8f4a4e', o: 1 });
  const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.quadraticCurveTo(3.4, 1.4, .2, 6); sail.lineTo(0, 0);
  for (const s of [1, -1]) b.add(new THREE.ExtrudeGeometry(sail, { depth: .07, bevelEnabled: false, curveSegments: 10 }), { p: [0, 1, .4], r: [0, s * Math.PI / 2, 0], s: [s > 0 ? 1.1 : .8, s > 0 ? 1 : .8, 1], d: '#fffaf0|#ffd9b8', o: 1 });
  b.add(ball(22, 14), { p: [0, 1.2, 0], s: [2.3, 2, 6], n: '#3fa0a8|#a8e6dc', o: 2 });
  b.add(ball(14, 10), { p: [0, 1.5, 6.4], s: [.8, .7, 3], n: '#3a97a0|#8fd8cf', o: 2 });
  for (const s of [-1, 1]) {
    b.add(ball(12, 8), { p: [s * 1.5, 1.8, 9.1], r: [0, s * .6, s * .25], s: [1.8, .2, .9], n: '#49b0b2', o: 2 });
    b.add(ball(12, 8), { p: [s * 2.9, .2, -1.8], r: [0, s * .5, -s * .5], s: [2, .2, .8], n: '#49b0b2', o: 2 });
    b.add(ball(10, 8), { p: [s * 2.0, 1.4, -3.5], s: [.2, .24, .24], n: '#fff0dc', o: 2, g: [0, 2] });
    for (let i = 0; i < 5; i++) b.add(ball(8, 6), { p: [s * 2.12 * Math.cos(i * .12), 2 + Math.sin(i) * .2, -1.6 + i * 1.3], s: [.2, .2, .2], n: '#7ff5d8', o: 2, g: [0, 1.8] });
  }
  return b.done(); }
export const arch = (() => { const b = new Build();
  for (const s of [-1, 1]) { b.add(cyl(.42, .56, 10.4, 12), { p: [s * 4.9, 3.6, 0], d: '#e23f45|#a52a47', n: '#2f8792|#123f4e' }); b.add(cyl(.72, .8, 1, 12), { p: [s * 4.9, -.4, 0], d: '#7d2a45', n: '#0e3040' });
    b.add(cyl(.3, .24, .8, 10), { p: [s * 3.5, 6.6, 0], d: '#fff1dc|#ffd45e', n: '#ffd2a6', g: [.4, 1.9] }); b.add(cyl(.03, .03, .7, 4), { p: [s * 3.5, 7.3, 0], d: '#7d2a45', n: '#0e3040' }); }
  b.add(box(11.4, .55, .75, .12), { p: [0, 7.7, 0], d: '#e23f45|#c0304a', n: '#2f8792|#1d6070' });
  b.add(box(13.4, .7, 1.1, .16), { p: [0, 9, 0], d: '#8f2a4a|#6d2044', n: '#1d5766|#123f4e' });
  for (const s of [-1, 1]) b.add(box(1.9, .6, 1.08, .16), { p: [s * 7.2, 9.34, 0], r: [0, 0, s * .36], d: '#8f2a4a', n: '#1d5766' });
  b.add(cyl(.62, .62, .3, 24), { p: [0, 8.3, .4], r: [Math.PI / 2, 0, 0], d: '#ffd45e', n: '#a8fff0', g: [.4, 1.7] });
  return b.done(); })();
export const SCENE = { isle0: island(0), isle1: island(1), isle2: island(2), isle3: island(3), spire: spire(), flyer: flyer(), swimmer: swimmer() };
