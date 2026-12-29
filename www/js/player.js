// The courier: a fox-masked runner with a lantern on their back.
import * as THREE from '../vendor/three.module.min.js';
import { Build, ball, box, cone, cyl, caps, lathe } from './build.js';
import { MAT_HERO, MAT_CLOTH, MAT_SHADOW } from './shade.js';

export const SKINS = [
  { id: 'ember', name: 'Ember', cost: 0, fur: '#f07a35', cloak: '#1f8f9c', scarf: '#ffd24a' },
  { id: 'frost', name: 'Frost', cost: 150, fur: '#e8f2f5', cloak: '#3a62b8', scarf: '#ff6f7d' },
  { id: 'moss', name: 'Moss', cost: 400, fur: '#c9a26a', cloak: '#3f7d4a', scarf: '#ff9a3c' },
  { id: 'plum', name: 'Plum', cost: 800, fur: '#8a5fb0', cloak: '#ffcf6a', scarf: '#54e0c8' },
  { id: 'soot', name: 'Soot', cost: 1500, fur: '#3a3440', cloak: '#d8344a', scarf: '#fff1dc' },
  { id: 'gilt', name: 'Gilt', cost: 3000, fur: '#ffc53d', cloak: '#fff3dc', scarf: '#e23f6d' },
];
const shade = (h, f, to = '#1a1030') => { const a = new THREE.Color(h).lerp(new THREE.Color(to), f); return '#' + a.getHexString(THREE.LinearSRGBColorSpace); };

export class Player {
  constructor() {
    this.root = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean);
    this.J = {}; this.t = 0; this.pts = Array.from({ length: 16 }, () => new THREE.Vector3());
    const n = this.pts.length, g = this.ribbon = new THREE.BufferGeometry(), f = (k, s) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 2 * s), s));
    ['position', 'normal', 'cD', 'cN', 'aG'].forEach(k => f(k, 3)); f('aO', 1);
    const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.scarf = new THREE.Mesh(g, MAT_CLOTH); this.scarf.frustumCulled = false; this.first = true;
  }
  part(name, parent, pos, b) {
    const j = new THREE.Group(); j.position.set(...pos); parent.add(j); this.J[name] = j;
    if (b) { const g = b.done(); for (const m of [MAT_HERO, MAT_SHADOW]) { const e = new THREE.Mesh(g, m); e.frustumCulled = false; if (m === MAT_SHADOW) e.renderOrder = 3; j.add(e); } }
    return j;
  }
  dress(s) {
    this.lean.clear();
    const F = s.fur, F2 = shade(F, .28, '#5a1430'), nF = shade(F, .34, '#0f4a5c'), nF2 = shade(F, .6, '#0f3a4c'), K = s.cloak, K2 = shade(K, .3), nK = shade(K, .35, '#0f4a5c'), nK2 = shade(K, .62, '#0a2c3c'), W = '#fff6e6', nW = '#c9f5ea', D = '#43233a', nD = '#10303e';
    const fur = { d: `${F}|${F2}`, n: `${nF}|${nF2}` }, cl = { d: `${K}|${K2}`, n: `${nK}|${nK2}` }, wh = { d: W, n: nW, g: [0, .25] }, dk = { d: D, n: nD };
    const hips = this.part('hips', this.lean, [0, .72, 0]);
    this.part('torso', hips, [0, 0, 0], new Build()
      .add(lathe([[.0, .62], [.13, .6], [.22, .5], [.27, .3], [.33, .06], [.42, -.2], [.4, -.22], [.28, -.1], [0, -.05]], 20), cl)
      .add(lathe([[.425, -.17], [.435, -.215], [.40, -.225]], 20), { d: s.scarf, n: s.scarf, g: [.1, .7] })
      .add(ball(14, 10), { p: [0, .58, 0], s: [.235, .12, .22], d: s.scarf, n: s.scarf, g: [0, .4] })
      // backpack lantern
      .add(box(.34, .34, .2, .06), { p: [0, .3, .3], d: '#a8584a|#7c3a44', n: '#1a4a5c' })
      .add(ball(14, 10), { p: [0, .3, .41], s: [.135, .135, .09], d: '#ffe9a8', n: '#ffd9a0', g: [1.25, 2.3] })
      .add(box(.38, .05, .3, .02), { p: [0, .49, .32], d: '#ffd45e', n: '#7ff0d6', g: [0, .6] })
      .add(box(.38, .05, .3, .02), { p: [0, .12, .32], d: '#ffd45e', n: '#7ff0d6', g: [0, .6] }));
    const head = new Build()
      .add(ball(22, 16), { p: [0, .24, 0], s: [.34, .31, .31], ...fur })
      .add(ball(18, 12), { p: [0, .19, -.12], s: [.27, .22, .24], ...wh })
      .add(cone(.12, .26, 12), { p: [0, .16, -.42], r: [-Math.PI / 2, 0, 0], ...wh })
      .add(ball(10, 8), { p: [0, .17, -.55], s: [.05, .042, .045], ...dk })
      .add(ball(14, 10), { p: [0, .37, -.13], s: [.13, .15, .2], ...fur })
      .add(ball(8, 6), { p: [0, .43, -.285], s: [.045, .065, .03], d: s.scarf, n: s.scarf, g: [.3, 1.8] });
    for (const e of [-1, 1]) {
      head.add(cone(.135, .4, 10), { p: [e * .2, .56, .02], r: [-.12, 0, -e * .26], s: [1, 1, .6], ...fur })
        .add(cone(.075, .25, 8), { p: [e * .197, .54, -.045], r: [-.12, 0, -e * .26], s: [1, 1, .5], d: '#ffb9a0', n: '#ff9cb8', g: [0, .5] })
        .add(cone(.06, .15, 8), { p: [e * .244, .70, .008], r: [-.12, 0, -e * .26], s: [1, 1, .62], ...dk })
        .add(ball(12, 9), { p: [e * .135, .255, -.31], r: [0, 0, e * .4], s: [.066, .04, .04], ...dk })
        .add(ball(8, 6), { p: [e * .125, .272, -.342], s: [.018, .018, .014], d: '#ffffff', n: '#ffd9a0', g: [1, 2] })
        .add(ball(10, 6), { p: [e * .21, .16, -.27], r: [0, e * -.6, 0], s: [.055, .03, .02], d: '#ff8a76', n: '#ff7fa4', g: [0, .8] })
        .add(cone(.09, .2, 6), { p: [e * .32, .14, -.02], r: [0, 0, -e * 2.0], s: [1, 1, .7], ...wh });
    }
    this.part('head', hips, [0, .58, 0], head);
    for (const [k, e] of [['L', -1], ['R', 1]]) {
      const leg = this.part('leg' + k, this.lean, [e * .15, .66, 0], new Build().add(caps(.092, .2), { p: [0, -.15, 0], ...dk }));
      this.part('shin' + k, leg, [0, -.31, 0], new Build().add(caps(.075, .17), { p: [0, -.12, 0], ...dk })
        .add(cyl(.1, .115, .13, 12), { p: [0, -.17, 0], d: s.scarf, n: s.scarf, g: [0, .5] })
        .add(ball(12, 8), { p: [0, -.28, -.055], s: [.115, .085, .175], d: '#8f3f45|#5d2638', n: '#1a4a5c' }));
      const arm = this.part('arm' + k, hips, [e * .25, .47, 0], new Build().add(caps(.075, .16), { p: [e * .02, -.12, 0], ...cl }));
      this.part('hand' + k, arm, [e * .03, -.26, 0], new Build().add(caps(.058, .13), { p: [0, -.1, 0], ...fur }).add(ball(12, 8), { p: [0, -.22, 0], s: [.088, .088, .088], ...wh }));
    }
    let p = this.part('tail0', hips, [0, .02, .2]);
    [[.12, .17], [.18, .19], [.19, .18], [.14, .17]].forEach(([r, L], i) => {
      p = this.part('tail' + (i + 1), p, [0, 0, i ? .2 : .04], new Build().add(ball(16, 12), { p: [0, 0, L * .55], s: [r, r, L * 1.05], ...(i > 2 ? wh : fur) }));
    });
    const c = new THREE.Color(s.scarf), A = this.ribbon.attributes;
    for (let i = 0; i < 32; i++) { const f = 1 - (i >> 1) / 50; A.cD.setXYZ(i, c.r * f, c.g * f, c.b * f); A.cN.setXYZ(i, c.r, c.g, c.b); A.aG.setXYZ(i, 0, .75, 0); }
    ['cD', 'cN', 'aG'].forEach(k => A[k].needsUpdate = true);
  }
  // st: {run 0..1, air, vy, slide, fall, speed, vx, menu}
  pose(dt, st) {
    const J = this.J, s = Math.sin, c = Math.cos, k = 1 - Math.exp(-dt * 18), to = (o, a, v) => o.rotation[a] += (v - o.rotation[a]) * k;
    this.t += dt * (st.run ? 8 + st.speed * .30 : 1.6); const t = this.t;
    if (st.idle) {
      const b = s(t * 1.2);
      J.hips.position.y = .72 + b * .012; to(J.hips, 'x', 0); to(J.head, 'x', .04 + b * .03); to(J.head, 'y', s(t * .4) * .25); to(J.head, 'z', s(t * .5) * .06);
      for (const [q, e] of [['L', -1], ['R', 1]]) { to(J['leg' + q], 'x', 0); to(J['shin' + q], 'x', 0); to(J['arm' + q], 'x', b * .06); to(J['arm' + q], 'z', e * .18); to(J['hand' + q], 'x', .3); }
    } else if (st.slide) {
      J.hips.position.y += (.34 - J.hips.position.y) * k; to(J.hips, 'x', 1.0); to(J.head, 'x', -.75);
      to(J.legL, 'x', 1.5); to(J.shinL, 'x', -.15); to(J.legR, 'x', 1.0); to(J.shinR, 'x', -1.7); to(J.armL, 'x', -1.3); to(J.armR, 'x', -.9); to(J.handL, 'x', .2); to(J.handR, 'x', .2);
      J.legL.position.y = J.legR.position.y = J.hips.position.y - .05;
    } else if (st.air) {
      const u = Math.max(-1, Math.min(1, st.vy / 9)); J.hips.position.y = .72; to(J.hips, 'x', -.18 * u - .1); to(J.head, 'x', .1);
      to(J.legL, 'x', 1.1 + u * .3); to(J.shinL, 'x', -1.3 - u * .3); to(J.legR, 'x', -.5 * u + .2); to(J.shinR, 'x', -.9);
      to(J.armL, 'x', 1.9); to(J.armR, 'x', 2.4); to(J.armL, 'z', -.7); to(J.armR, 'z', .7); to(J.handL, 'x', .4); to(J.handR, 'x', .4);
    } else {
      J.hips.position.y = .70 + Math.abs(s(t)) * .09; to(J.hips, 'x', -.24); J.hips.rotation.y = s(t) * .16; to(J.head, 'x', .2); J.head.rotation.y = -s(t) * .14; to(J.head, 'z', 0);
      for (const [q, e] of [['L', 1], ['R', -1]]) {
        J['leg' + q].rotation.x = s(t) * e * 1.0 + .15; J['shin' + q].rotation.x = -.25 - Math.max(0, c(t) * e) * 1.5;
        J['arm' + q].rotation.x = -s(t) * e * 1.05; J['hand' + q].rotation.x = 1.25; to(J['arm' + q], 'z', q === 'L' ? -.2 : .2);
      }
    }
    if (!st.slide) J.legL.position.y = J.legR.position.y = .66 + (J.hips.position.y - .72) * .6;
    for (let i = 1; i < 5; i++) { J['tail' + i].rotation.x = (st.idle ? -.28 : i === 1 ? -.35 : .04) + s(t * (st.idle ? 1 : 2) - i * .8) * .10; J['tail' + i].rotation.y = s(t - i * .7) * (st.idle ? .22 : .16) - st.vx * .03; }
    this.lean.rotation.z += (-st.vx * .035 - this.lean.rotation.z) * k; this.lean.rotation.y += (-st.vx * .05 - this.lean.rotation.y) * k;
  }
  flow(dt, wind, idle) { // the scarf
    const P = this.pts, r = this.root; r.updateMatrixWorld(true);
    const a = new THREE.Vector3(.12, .60, .2).applyMatrix4(this.J.hips.matrixWorld);
    if (this.first) { P.forEach((p, i) => p.copy(a).add({ x: 0, y: 0, z: i * .1 })); this.first = false; }
    P[0].copy(a); const T = this.t, A = this.ribbon.attributes;
    for (let i = 1; i < P.length; i++) {
      const p = P[i], q = P[i - 1], u = i / P.length;
      const dx = idle ? .085 : .012 + Math.sin(T * .9 - i * .45) * .02, dy = idle ? .012 + Math.sin(T * 1.6 - i * .55) * .035 : .035 + Math.sin(T * 1.1 - i * .6) * .035 * (1 + u), dz = idle ? .05 : .105;
      const e = 1 - Math.exp(-dt * 26); p.x += (q.x + dx - p.x) * e; p.y += (q.y + dy - p.y) * e; p.z += (q.z + dz - p.z) * e;
      const d = p.distanceTo(q); if (d > .15) p.lerpVectors(q, p, .15 / d);
    }
    for (let i = 0; i < P.length; i++) {
      const w = .075 + .05 * Math.sin(i / P.length * Math.PI) + (i / P.length) * .03, tw = Math.sin(T - i * .5) * .6 + .9, x = Math.cos(tw) * w, y = Math.sin(tw) * w;
      A.position.setXYZ(i * 2, P[i].x - x, P[i].y - y, P[i].z); A.position.setXYZ(i * 2 + 1, P[i].x + x, P[i].y + y, P[i].z);
      for (const j of [0, 1]) A.normal.setXYZ(i * 2 + j, -Math.sin(tw) * .6, Math.cos(tw), .4);
    }
    A.position.needsUpdate = A.normal.needsUpdate = true;
  }
}
