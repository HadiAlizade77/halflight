// Lays the bridge ahead of the player: obstacles, gaps, pickups and scenery.
import * as THREE from '../vendor/three.module.min.js';
import { GEO, SCENE, tiles, pier, arch, LW, TL } from './build.js';
import { MAT, MAT_SHADOW } from './shade.js';

let seed = (Math.random() * 1e9) | 0;
export const setSeed = s => { seed = s | 0; };
export const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + rnd() * (b - a), pick = a => a[(rnd() * a.length) | 0], AHEAD = 165;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Track {
  constructor(scene) {
    this.scene = scene; this.pool = {}; this.m = new THREE.Matrix4();
    this.tileM = tiles.map(g => this.inst(g, 40)); this.pierM = this.inst(pier, 10);
    this.sunM = this.inst(GEO.sun, 140); this.moonM = this.inst(GEO.moon, 140);
    this.reset(0);
  }
  inst(g, n) { const m = new THREE.InstancedMesh(g, MAT, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); return m; }
  take(key, geo, shadow) {
    let o = (this.pool[key] ??= []).pop();
    if (!o) { o = new THREE.Mesh(geo, MAT); o.key = key; o.frustumCulled = false; if (shadow) { const s = new THREE.Mesh(geo, MAT_SHADOW); s.frustumCulled = false; s.renderOrder = 2; o.add(s); } this.scene.add(o); }
    o.visible = true; o.rotation.set(0, 0, 0); o.scale.setScalar(1); return o;
  }
  give(o) { o.visible = false; this.pool[o.key].push(o); }
  reset(mode) { // mode: 'menu' | 'learn' | 'run'
    for (const r of this.rows ?? []) r.mesh.forEach(o => this.give(o)); for (const s of this.scn ?? []) this.give(s.o); for (const o of this.orbs ?? []) this.give(o.o);
    this.rows = []; this.glints = []; this.orbs = []; this.scn = []; this.gaps = new Map(); this.mode = mode;
    this.next = mode === 'run' ? 48 : 40; this.want = 0; this.last = ''; this.step = 0; this.orbAt = 260; this.sceneAt = [-30, -20]; this.archAt = 66; this.lane = 0; this.n = 0;
  }
  gap(s) { return this.gaps.get(Math.floor(s / TL)) ?? -1; } // world in which this tile is missing, or -1
  row(s, cells, more = {}) {
    const r = { s, cells, gate: -1, gap: -1, len: 0, hit: false, mesh: [], ...more };
    cells.forEach((c, i) => { if (!c) return; const k = c.t === 'block' && c.w >= 0 ? 'block' + c.w : c.t, o = this.take(k, GEO[k], true); o.position.x = (i - 1) * LW; if (k === 'block1') o.rotation.y = R(-.3, .3); c.mesh = o; r.mesh.push(o); });
    if (r.gate >= 0) { const o = this.take('gate' + r.gate, GEO['gate' + r.gate], true); o.position.x = 0; r.mesh.push(o); }
    if (r.gap >= 0) for (let i = 0; i < r.len / TL; i++) this.gaps.set(Math.floor(s / TL) + i, r.gap);
    this.rows.push(r); this.n++; return r;
  }
  line(s, lane, w, n, shape) { // a run of glints
    for (let i = 0; i < n; i++) this.glints.push({ s: s + i * 1.7, x: (lane - 1) * LW, y: shape === 'arc' ? .8 + Math.sin(i / (n - 1) * Math.PI) * 1.75 : .8, w, got: false });
  }
  lay(speed, diff) {
    const s = this.next, W = w => ({ t: 'block', w }), any = (w = -1) => ({ t: 'block', w });
    let gapS = speed * (1.28 - diff * .42) + 2;
    if (this.mode === 'learn') {
      const L = [
        () => this.row(s, [null, any(), any()], { hint: 'Swipe left or right to change lanes' }), () => this.row(s, [any(), any(), null], { hint: 'Swipe left or right to change lanes' }),
        () => this.row(s, [{ t: 'bar', w: -1 }, { t: 'bar', w: -1 }, { t: 'bar', w: -1 }], { hint: 'Swipe up to jump' }), () => this.row(s, [{ t: 'beam', w: -1 }, { t: 'beam', w: -1 }, { t: 'beam', w: -1 }], { hint: 'Swipe down to slide' }),
        () => this.row(s, [null, null, null], { gate: 0, hint: 'These doors are only shut by day. Tap to cross into night' }), () => this.row(s, [null, null, null], { gate: 1, hint: 'Crystal grows here at night. Tap to cross back' }),
        () => this.row(Math.ceil(s / TL) * TL, [null, null, null], { gap: 0, len: 18, hint: 'By day this bridge is gone. Tap before the edge' }),
      ];
      if (this.step < L.length) { L[this.step](); this.step++; this.next += this.step === L.length ? 58 : 34; if (this.step === L.length) { this.want = 1; this.mode = 'run'; } return; }
    }
    const kinds = { block: 3, two: 2.4, bar: 1.6, beam: 1.6, mix: 1 + diff * 3, gate: 3, gap: 1.8 + diff, split: diff > .12 ? 1.6 + diff * 2 : 0, flip: diff > .3 ? 1.2 + diff * 2 : 0 };
    if (kinds[this.last]) kinds[this.last] *= .35;
    let t = rnd() * Object.values(kinds).reduce((a, b) => a + b), k; for (k in kinds) if ((t -= kinds[k]) < 0) break;
    this.last = k; let len = 0; const other = rnd() < .5 ? 0 : 1, free = Math.max(0, Math.min(2, this.lane + pick([-1, 1, 1, -1, 0])));
    if (k === 'block') { const l = this.lane, c = [null, null, null]; c[l] = any(); this.row(s, c); const f = pick([0, 1, 2].filter(i => i !== l)); this.line(s - 5, f, other, 6); this.lane = f; }
    if (k === 'two') { const c = [any(), any(), any()]; c[free] = null; this.row(s, c); this.line(s - 5, free, other, 7); this.lane = free; }
    if (k === 'bar' || k === 'beam') { const c = [0, 1, 2].map(() => ({ t: k, w: -1 })); if (diff < .4 && rnd() < .5) c[pick([0, 1, 2])] = null; this.row(s, c); this.line(s - 4.3, this.lane, k === 'bar' ? other : -1, 6, k === 'bar' ? 'arc' : ''); }
    if (k === 'mix') { const c = shuffle([any(), { t: 'bar', w: -1 }, { t: 'beam', w: -1 }]); this.row(s, c); this.lane = c.findIndex(q => q.t !== 'block'); }
    if (k === 'split') { const c = shuffle([any(), W(0), W(1)]); this.row(s, c); const f = c.findIndex(q => q.w === 0); this.line(s - 5, f, 1, 7); this.line(s - 5, c.findIndex(q => q.w === 1), 0, 7); this.lane = f; }
    if (k === 'gate') { const w = rnd() < .78 ? this.want : 1 - this.want; this.row(s, [null, null, null], { gate: w }); this.want = 1 - w; this.line(s + 3, this.lane, 1 - w, 7); }
    if (k === 'flip') { const w = this.want; this.row(s, [null, null, null], { gate: w }); len = speed * .95; this.row(s + len, [null, null, null], { gate: 1 - w }); this.want = w; this.last = 'gate'; }
    if (k === 'gap') { const w = rnd() < .8 ? this.want : 1 - this.want, a = Math.ceil(s / TL) * TL; len = TL * (rnd() < .5 ? 3 : 4) + (diff > .5 ? TL : 0); this.row(a, [null, null, null], { gap: w, len }); this.line(a + 1, this.lane, 1 - w, (len / 1.7) | 0); this.want = 1 - w; len += a - s; }
    this.next = s + len + gapS;
    if (s > this.orbAt) { this.orbAt = s + R(330, 520); const key = pick(['orbHalf', 'orbPull', 'orbHush']), o = this.take(key, GEO[key]); this.orbs.push({ s: this.next - gapS * .5, x: (pick([0, 1, 2]) - 1) * LW, key, o }); this.scenery; }
  }
  scenery(D) {
    [-1, 1].forEach((side, i) => {
      while (this.sceneAt[i] < D + 215) {
        const s = this.sceneAt[i], k = pick(['isle0', 'isle1', 'isle2', 'isle3', 'flyer', 'flyer', 'swimmer', 'spire']), o = this.take(k, SCENE[k]); let x, y, z = 1, dr = 0;
        if (k === 'flyer') { x = R(9, 30); y = R(1, 13); z = R(.8, 1.5); } else if (k === 'swimmer') { x = R(14, 40); y = -13.4; dr = R(-3, -1); o.rotation.y = Math.PI + side * R(-.2, .5); z = R(1, 1.5); }
        else if (k === 'spire') { x = R(18, 44); y = -4; z = R(.8, 1.4); } else { x = R(15, 34); y = R(-9, 1); z = R(.75, 1.2); o.rotation.y = R(0, 6); }
        o.scale.setScalar(z); o.position.x = side * x; this.scn.push({ s, o, y, k, dr, ph: R(0, 6) }); this.sceneAt[i] += R(10, 19);
      }
    });
    while (this.archAt < D + 200) { const o = this.take('arch', arch, true); o.position.x = 0; this.scn.push({ s: this.archAt, o, y: 0, k: 'arch', dr: 0, ph: 0 }); this.archAt += R(70, 120); }
  }
  update(D, dt, T, speed, diff) {
    if (this.mode !== 'menu') while (this.next < D + AHEAD) this.lay(speed, diff);
    this.scenery(D);
    const { m } = this, q = [0, 0, 0]; let pi = 0;
    const i0 = Math.floor((D - 14) / TL);
    for (let i = i0; i < i0 + 32; i++) { const z = -(i * TL + TL / 2 - D), g = this.gaps.get(i) ?? -1, k = g < 0 ? 0 : g === 0 ? 2 : 1; this.tileM[k].setMatrixAt(q[k]++, m.makeTranslation(0, 0, z)); if (i % 5 === 0 && g < 0) this.pierM.setMatrixAt(pi++, m.makeTranslation(0, 0, z)); }
    this.tileM.forEach((t, k) => { t.count = q[k]; t.instanceMatrix.needsUpdate = true; }); this.pierM.count = pi; this.pierM.instanceMatrix.needsUpdate = true;
    for (const i of this.gaps.keys()) if (i < i0) this.gaps.delete(i);
    this.rows = this.rows.filter(r => { if (r.s + r.len < D - 9) { r.mesh.forEach(o => this.give(o)); return false; } for (const o of r.mesh) o.position.z = -(r.s - D); return true; });
    this.scn = this.scn.filter(r => { if (r.s < D - 24) { this.give(r.o); return false; } r.s += r.dr * dt; r.o.position.z = -(r.s - D); r.o.position.y = r.y + Math.sin(T * .6 + r.ph) * (r.k === 'flyer' ? .9 : r.k === 'arch' || r.k === 'spire' ? 0 : .3); return true; });
    this.orbs = this.orbs.filter(r => { if (r.got || r.s < D - 8) { this.give(r.o); return false; } r.o.position.set(r.x, 1.25 + Math.sin(T * 3) * .12, -(r.s - D)); r.o.rotation.y = T * 1.8; return true; });
    this.glints = this.glints.filter(g => !g.got && g.s > D - 8);
    let a = 0, b = 0; const e = this.e ??= new THREE.Object3D();
    for (const g of this.glints) { e.position.set(g.x, g.y, -(g.s - D)); e.rotation.y = T * 2.6 + g.s * .25; e.updateMatrix(); if (g.w !== 1 && a < 140) this.sunM.setMatrixAt(a++, e.matrix); if (g.w !== 0 && b < 140) this.moonM.setMatrixAt(b++, e.matrix); }
    this.sunM.count = a; this.moonM.count = b; this.sunM.instanceMatrix.needsUpdate = this.moonM.instanceMatrix.needsUpdate = true;
  }
}
