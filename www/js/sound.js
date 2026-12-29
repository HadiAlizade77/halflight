// The score has two arrangements of the same tune, one per world, playing in step. Crossing fades between them.
let C, out, day, night, both, wet, timer, step = 0, nextT = 0, noise; let muted = false, world = 0, drive = 0;
const f = n => 440 * 2 ** ((n - 69) / 12);
const CH = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], TUNE = [76, 0, 79, 81, 0, 79, 76, 0, 74, 0, 76, 72, 0, 0, 69, 0, 72, 0, 74, 76, 0, 79, 0, 76, 74, 0, 71, 0, 74, 0, 0, 0];
function env(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function tone(type, n, t, v, a, d, to, slide) { const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f(n), t); if (slide) o.frequency.exponentialRampToValueAtTime(f(slide), t + a + d); env(g, t, a, v, d); o.connect(g).connect(to); o.start(t); o.stop(t + a + d + .05); }
function hiss(t, v, d, freq, to, q = 1, type = 'bandpass', end) { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(freq, t); if (end) b.frequency.exponentialRampToValueAtTime(end, t + d); env(g, t, .004, v, d); s.connect(b).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + d + .05); }
function beat(i, t) {
  const bar = (i >> 4) % 4, c = CH[bar], b = i % 16, L = 60 / 124 / 4;
  if (b % 8 === 0) tone('sine', 40, t, .5, .003, .2, both, 26);
  if (b % 8 === 4 && drive > .02) { hiss(t, .16, .13, 1900, both, .7); }
  if (b % 4 === 2) hiss(t, .06, .04, 8000, both, .5, 'highpass');
  if (b % 2 === 0 && drive > .25) hiss(t, .03, .03, 9500, both, .5, 'highpass');
  if ([0, 3, 6, 10, 12].includes(b)) tone('triangle', c[0] - 12 + (b === 10 ? 7 : 0), t, .30, .006, L * 2.2, both);
  // day: plucked and bright
  tone('triangle', c[[0, 2, 1, 3, 2, 1, 3, 2][b % 8]] + 12, t, b % 4 ? .07 : .12, .003, .22, day);
  const m = TUNE[i % 32]; if (m) { tone('triangle', m, t, .20, .005, .34, day); tone('square', m + 12, t, .022, .003, .12, day); tone('sine', m, t, .14, .02, 1.1, night); tone('sine', m + 19, t, .035, .004, .7, night); }
  // night: long and glassy
  if (b === 0) for (const n of c) for (const dt of [-.06, .06]) tone('sawtooth', n + dt, t, .028, .35, L * 19, night);
  if (b % 4 === 2) tone('sine', c[(b >> 2) % 4] + 24, t, .05, .004, .8, night);
}
export const Sound = {
  start() {
    if (C) { C.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; C = new A();
    noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    out = C.createGain(); out.gain.value = muted ? 0 : .8; const cp = C.createDynamicsCompressor(); out.connect(cp).connect(C.destination);
    const ir = C.createBuffer(2, C.sampleRate * 2, C.sampleRate); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3; }
    wet = C.createConvolver(); wet.buffer = ir; const wg = C.createGain(); wg.gain.value = .32; wet.connect(wg).connect(out);
    const bus = v => { const g = C.createGain(); g.gain.value = v; g.connect(out); g.connect(wet); return g; };
    day = bus(.6); const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; const ng = bus(0); lp.connect(ng); night = lp; night.vol = ng; both = C.createGain(); both.gain.value = .5; both.connect(out); this.fx = bus(.7);
    nextT = C.currentTime + .1; timer = setInterval(() => { if (C.state !== 'running') return; if (nextT < C.currentTime - .3) nextT = C.currentTime + .05; while (nextT < C.currentTime + .18) { beat(step++, nextT); nextT += 60 / (118 + drive * 16) / 4; } }, 40);
    this.world(world);
  },
  world(w) { world = w; if (!C) return; const t = C.currentTime; day.gain.setTargetAtTime(w ? .04 : .6, t, .08); night.vol.gain.setTargetAtTime(w ? .9 : 0, t, .10); },
  drive(v) { drive = v; }, mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .8, C.currentTime, .02); },
  pause(p) { if (C) p ? C.suspend() : C.resume(); },
  play(k, n = 0) {
    if (!C || C.state !== 'running') return; const t = C.currentTime, x = this.fx, P = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    if (k === 'glint') tone('sine', 76 + P[Math.min(n, 10)], t, .16, .002, .16, x);
    if (k === 'jump') hiss(t, .20, .20, 500, x, 1.2, 'bandpass', 1600); if (k === 'slide') hiss(t, .2, .32, 1500, x, 1, 'bandpass', 350); if (k === 'lane') hiss(t, .10, .09, 1100, x);
    if (k === 'shift') { hiss(t, .36, .5, n ? 3200 : 300, x, 1.4, 'bandpass', n ? 260 : 4200); tone('sine', n ? 69 : 57, t, .22, .01, .5, x, n ? 57 : 69); }
    if (k === 'perfect') [0, 4, 7, 12].forEach((a, i) => tone('triangle', 76 + a, t + i * .05, .17, .003, .45, x));
    if (k === 'hit') { tone('sine', 45, t, .7, .002, .35, x, 24); hiss(t, .5, .25, 700, x, .6); }
    if (k === 'orb') [0, 7, 12, 16, 19].forEach((a, i) => tone('sine', 69 + a, t + i * .04, .15, .004, .6, x));
    if (k === 'end') { [57, 56, 52, 45].forEach((a, i) => tone('sawtooth', a - 12, t + i * .16, .10, .02, .8, x)); tone('sine', 33, t, .7, .02, 1.6, x, 21); }
    if (k === 'ui') tone('sine', 76, t, .1, .002, .09, x);
  },
};
