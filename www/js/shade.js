// All materials. One "uber" material draws every solid thing in both worlds at once:
// each vertex carries a day colour and a night colour, and each pixel decides which world it is in.
import * as THREE from '../vendor/three.module.min.js';

THREE.ColorManagement.enabled = false;

export const U = {
  uT: { value: 0 },          // seconds
  uScroll: { value: 0 },     // metres run
  uOld: { value: 0 },        // world outside the ripple (0 day, 1 night)
  uNew: { value: 0 },        // world inside the ripple
  uR: { value: 1e4 },        // ripple radius
  uO: { value: new THREE.Vector3() },
  uHalf: { value: 0 },       // 1 while both worlds are open
  uBend: { value: new THREE.Vector2(0, 0.0009) },
  uCam: { value: new THREE.Vector3() },
  uL: { value: new THREE.Vector3(0.5, 0.8, 0.3) },
};

export const GLSL = /* glsl */`
precision highp float;
uniform float uT, uScroll, uOld, uNew, uR, uHalf;
uniform vec3 uO, uCam;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
// x: which world this point is in, y: brightness of the border between worlds
vec2 worldAt(vec3 p){
  float w = uNew, e = 0.;
  if (uR < 9000.) {
    float d = length(p - uO);
    d += (vn(p.xz*.7 + uT) + vn(p.xy*.9 - uT) - 1.) * min(2.2, .4 + uR*.05);
    w = d < uR ? uNew : uOld;
    e = exp(-abs(d - uR) * 3.2 / (1. + uR*.09));
  }
  if (uHalf > .5) {
    float a = sin(p.z*.2 + p.y*.42 + p.x*.33 + uT*2.4) + (vn(p.xy*.8+uT)-.5)*.6;
    w = step(0., a);
    e = max(e, smoothstep(.13, 0., abs(a)) * .8);
  }
  return vec2(w, e);
}
vec3 skyBase(vec3 d, float w){
  float y = max(d.y, 0.);
  vec3 a = mix(vec3(1.,.87,.70), vec3(.50,.84,.87), smoothstep(0.,.24,y));
  a = mix(a, vec3(.13,.55,.74), smoothstep(.16,.8,y));
  vec3 b = mix(vec3(.20,.58,.56), vec3(.055,.27,.36), smoothstep(0.,.22,y));
  b = mix(b, vec3(.02,.08,.15), smoothstep(.14,.75,y));
  return mix(a, b, w);
}
`;

const BEND = /* glsl */`
uniform vec2 uBend;
vec3 bend(vec3 p){ float d = max(0., 4. - p.z); p.y -= d*d*uBend.y; p.x += d*d*uBend.x; return p; }
`;

const uberVert = /* glsl */`
precision highp float;
attribute vec3 cD, cN; attribute vec3 aG; attribute float aO;
uniform float uT; ${BEND}
varying vec3 vP, vB, vN, vD, vC; varying vec2 vG; varying float vO;
void main(){
  vec4 q = vec4(position, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
    q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
  #endif
  vec3 p = (modelMatrix * q).xyz;
  p.x += sin(uT*1.9 + p.y*.8 + p.z*.3) * aG.z;
  p.z += cos(uT*1.5 + p.y*.7 + p.x*.3) * aG.z * .6;
  vP = p; vN = mat3(modelMatrix) * n; vD = cD; vC = cN; vG = aG.xy; vO = aO;
  vB = bend(p);
  gl_Position = projectionMatrix * viewMatrix * vec4(vB, 1.);
}`;

const uberFrag = /* glsl */`
${GLSL}
uniform vec3 uL; uniform float uFlash;
varying vec3 vP, vB, vN, vD, vC; varying vec2 vG; varying float vO;
void main(){
  vec2 W = worldAt(vP); float w = W.x;
  vec3 V = normalize(uCam - vP), N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  float nv = max(dot(N, V), 0.);
  vec3 toP = vB - uCam; float dist = length(toP);
  vec3 sky = skyBase(toP / dist, w);
  float fog = 1. - exp(-pow(dist * .0098, 2.1));
  int o = int(vO + .5);
  if (o > 0) {
    float want = mod(float(o) - 1., 2.);
    if (abs(want - w) > .5) {
      if (o < 3) discard;
      // the other world's version of a thing: scan lines and a bright outline
      float line = step(.8, fract((vP.y + vP.z*.5)*2.4 - uT*.5));
      float rim = step(nv, .34);
      if (line + rim < .5 || dist > 75.) discard;
      vec3 g = want < .5 ? vec3(1.,.72,.42) : vec3(.42,.95,.86);
      gl_FragColor = vec4(mix(g, sky, max(fog, .25)), 1.);
      return;
    }
  }
  vec3 base = mix(vD, vC, w);
  float glow = mix(vG.x, vG.y, w);
  float lit = smoothstep(-.3, .75, dot(N, uL));
  float up = N.y*.5 + .5;
  vec3 amb = mix(mix(vec3(.60,.47,.52), vec3(.66,.80,.92), up), mix(vec3(.12,.25,.33), vec3(.24,.50,.60), up), w);
  vec3 sun = mix(vec3(.62,.47,.30), vec3(.30,.52,.55), w);
  vec3 col = base * (amb + sun * lit);
  float rim = pow(1. - nv, 3.) * (.35 + up*.65);
  col += rim * mix(vec3(.42,.30,.16), vec3(.12,.44,.46), w);
  vec3 H = normalize(uL + V);
  col += pow(max(dot(N, H), 0.), 28.) * mix(vec3(.16,.13,.08), vec3(.10,.24,.25), w);
  col = mix(col, base * (1. + max(0., glow - 1.)), min(glow, 1.));
  col *= mix(.55, 1., smoothstep(-13., -.4, vP.y));
  col = mix(col, sky, fog * (1. - .45*min(glow,1.)));
  col += W.y * mix(vec3(1.,.70,.35), vec3(.35,1.,.86), uNew) * 1.5;
  col = mix(col, vec3(1.), uFlash);
  gl_FragColor = vec4(col, 1.);
}`;

function uber(extra = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uFlash: { value: 0 } }, vertexShader: uberVert, fragmentShader: uberFrag, ...extra });
}
export const MAT = uber();
export const MAT_HERO = uber();
export const MAT_CLOTH = uber({ side: THREE.DoubleSide });

// Flat shadows cast on the bridge. The stencil keeps overlaps from doubling up.
export const MAT_SHADOW = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  vertexShader: /* glsl */`
    precision highp float; attribute float aO; uniform vec3 uL; ${BEND}
    varying vec3 vP; varying vec2 vS; varying float vO;
    void main(){ vec3 p = (modelMatrix * vec4(position,1.)).xyz; vP = p; vO = aO;
      p.xz -= uL.xz / uL.y * max(p.y, 0.); p.y = .035; vS = p.xz;
      gl_Position = projectionMatrix * viewMatrix * vec4(bend(p), 1.); }`,
  fragmentShader: /* glsl */`${GLSL}
    varying vec3 vP; varying vec2 vS; varying float vO;
    void main(){ if (abs(vS.x) > 3.55 || vS.y < -70.) discard; float w = worldAt(vP).x; int o = int(vO+.5);
      if (o > 0 && abs(mod(float(o)-1.,2.) - w) > .5) discard;
      gl_FragColor = vec4(mix(vec3(.36,.13,.22), vec3(0.,.04,.09), w), mix(.36,.5,w) * smoothstep(-70.,-40.,vS.y)); }`,
});

export const MAT_SKY = new THREE.ShaderMaterial({
  uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
  vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position.z = gl_Position.w * .9999; }`,
  fragmentShader: /* glsl */`${GLSL}
    varying vec3 vD;
    float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.1+7.)*.28 + vn(p*4.3+3.)*.17; }
    void main(){
      vec3 d = normalize(vD); vec2 W = worldAt(d * 130.); float w = W.x;
      vec3 col = skyBase(d, w); float y = d.y;
      // the same disc is a pale sun by day and a coral moon by night
      vec3 sd = normalize(vec3(-.30, .33, -1.)); float a = acos(clamp(dot(d, sd), -1., 1.));
      vec2 q = d.xy - sd.xy;
      if (w < .5) {
        col += vec3(1.,.80,.45) * exp(-a*7.) * .55;
        col = mix(col, vec3(1.,.97,.86), smoothstep(.112, .106, a));
        vec2 c = vec2(d.x / (abs(d.z)+.25), y * 3.4);
        float n = fbm(c * vec2(1.7, 2.1) + vec2(uT*.012, 0.));
        float m = smoothstep(.50, .60, n) * smoothstep(.02, .16, y) * smoothstep(.95, .35, y);
        float under = fbm(c * vec2(1.7, 2.1) + vec2(uT*.012 + .05, .16));
        col = mix(col, mix(vec3(1.,.80,.70), vec3(1.,.985,.95), smoothstep(.05, -.10, under - n)), m * .92);
      } else {
        col += vec3(1.,.42,.42) * exp(-a*6.) * .30;
        float disc = smoothstep(.152, .146, a);
        float crater = smoothstep(.45, .62, fbm(q*22. + 4.));
        vec3 moon = mix(vec3(1.,.70,.60), vec3(.91,.47,.47), crater) * (.80 + .35*smoothstep(-.14, .14, q.x + q.y));
        col = mix(col, moon, disc);
        vec2 g = vec2(atan(d.x, -d.z) * 34., y * 40.); vec2 id = floor(g); float r = h21(id);
        vec2 off = fract(g) - .5 - (vec2(h21(id+3.), h21(id+9.)) - .5) * .7;
        float s = step(.80, r) * smoothstep(.10*r, 0., length(off)) * (.55 + .45*sin(uT*2. + r*90.));
        col += s * vec3(.85,1.,.96) * (1. - disc) * smoothstep(.06, .25, y);
        float au = fbm(vec2(d.x*2.6 + uT*.03, y*1.1)); float band = smoothstep(.13, 0., abs(au - .5)) * smoothstep(.12,.32,y) * smoothstep(.85,.38,y);
        col += band * mix(vec3(.10,.62,.50), vec3(.16,.32,.52), smoothstep(.2,.6,y)) * .42;
      }
      col += W.y * mix(vec3(1.,.70,.35), vec3(.35,1.,.86), uNew) * .8;
      gl_FragColor = vec4(col, 1.);
    }`,
});

export const MAT_SEA = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `precision highp float; ${BEND} varying vec3 vP, vB; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; vB = bend(vP); gl_Position = projectionMatrix*viewMatrix*vec4(vB,1.); }`,
  fragmentShader: /* glsl */`${GLSL}
    varying vec3 vP, vB;
    void main(){
      vec2 W = worldAt(vP); float w = W.x; vec2 q = vec2(vP.x, vP.z - uScroll) * .105;
      vec3 t = vB - uCam; float dist = length(t); vec3 dir = t / dist;
      float n = vn(q + vec2(uT*.10, uT*.05)) + vn(q*2.03 - vec2(uT*.13, 0.)) - 1.;
      float far = smoothstep(150., 30., dist);
      float foam = smoothstep(.085, .02, abs(n)) * smoothstep(.30, .62, vn(q*.55 + 3.)) * far;
      float deep = vn(q*.32 + 9.);
      vec3 a = mix(vec3(.10,.62,.70), vec3(.24,.78,.78), deep) + n*.06;
      vec3 b = mix(vec3(.02,.13,.20), vec3(.03,.25,.31), deep) + n*.02;
      vec3 c = mix(mix(a, vec3(.95,1.,.95), foam*.85), b + foam*vec3(.12,.72,.62), w);
      float gl = smoothstep(.35, 0., abs(dir.x/-dir.z + .30)) * step(dir.z, 0.);
      c += gl * smoothstep(.55,.75, vn(q*vec2(1.4,5.) + uT*.4)) * mix(vec3(.45,.36,.2), vec3(.55,.22,.22), w) * .6;
      float fog = 1. - exp(-pow(dist * .0105, 2.));
      c = mix(c, skyBase(dir, w), fog);
      c += W.y * mix(vec3(1.,.70,.35), vec3(.35,1.,.86), uNew) * 1.2;
      gl_FragColor = vec4(c, 1.);
    }`,
});

// Drifting pollen by day, fireflies by night
export const MAT_MOTES = new THREE.ShaderMaterial({
  uniforms: { ...U, uPx: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `precision highp float; uniform float uT, uScroll, uPx; varying vec3 vP; varying float vA;
    void main(){ vec3 p = position; p.z = mod(p.z + uScroll, 60.) - 56.; p.x += sin(uT*.7 + position.y*4.)*.8; p.y += sin(uT*.9 + position.x*3.)*.5;
      vP = p; vec4 m = viewMatrix * vec4(p,1.); gl_Position = projectionMatrix * m; vA = .5 + .5*sin(uT*3. + position.x*7.);
      gl_PointSize = min(uPx * .075 / -m.z, uPx*.02); }`,
  fragmentShader: `${GLSL} varying vec3 vP; varying float vA;
    void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; float w = worldAt(vP).x;
      float s = mix(smoothstep(.5,.2,r)*.40, pow(1.-r*2., 2.)*vA*1.2, w);
      gl_FragColor = vec4(mix(vec3(1.,.90,.62), vec3(.45,1.,.80), w), s); }`,
});

export const MAT_SPARK = new THREE.ShaderMaterial({
  uniforms: { uPx: { value: 800 }, uBend: U.uBend }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `precision highp float; attribute vec4 aC; attribute float aZ; uniform float uPx; ${BEND} varying vec4 vC;
    void main(){ vC = aC; vec4 m = viewMatrix * vec4(bend(position),1.); gl_Position = projectionMatrix*m; gl_PointSize = aC.a <= 0. ? 0. : uPx * aZ / max(.5, -m.z); }`,
  fragmentShader: `precision highp float; varying vec4 vC; void main(){ float r = length(gl_PointCoord-.5)*2.; if (r > 1.) discard; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.,.3,r)); }`,
});
