// Bloom, grading and the Hollow creeping in from the edges of the screen.
import * as THREE from '../vendor/three.module.min.js';

const V = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'precision highp float; varying vec2 v;' + fragmentShader, uniforms, depthTest: false, depthWrite: false });

export class Post {
  constructor(renderer) {
    this.r = renderer;
    const o = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { samples: 4, stencilBuffer: true, type: THREE.HalfFloatType });
    this.a = new THREE.WebGLRenderTarget(4, 4, { ...o, type: THREE.HalfFloatType });
    this.b = this.a.clone(); this.c = this.a.clone(); this.d = this.a.clone();
    this.bright = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.);
      for (int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.); c += min(texture2D(t, v + o*px).rgb, vec3(3.)); } c *= .25;
      float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.93, 1.5, l), 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = pass(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t,v).rgb*.227;
      c += (texture2D(t,v+d*1.385).rgb + texture2D(t,v-d*1.385).rgb)*.316; c += (texture2D(t,v+d*3.231).rgb + texture2D(t,v-d*3.231).rgb)*.0703; gl_FragColor = vec4(c,1.); }`,
      { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.fin = pass(`uniform sampler2D t, b1, b2; uniform float uT, uHollow, uShift, uAsp, uFast;
      float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float eye(vec2 p, vec2 c, float s, float k){ vec2 q = (p-c)/s; q.y *= 1.5; float open = smoothstep(k, k+.08, uHollow) * (1. - step(.965, sin(uT*1.3 + c.x*40.)));
        q.y /= max(open, .01); float e = smoothstep(1., .88, length(q)); float pu = smoothstep(.34, .42, length((q - vec2(-c.x*.5, 0.)) * vec2(1.9,.62))); return e * pu * step(.02, open); }
      void main(){
        vec2 q = v - .5; float r2 = dot(q,q);
        vec2 ca = q * r2 * uShift * .11;
        vec3 c = vec3(texture2D(t, v + ca).r, texture2D(t, v).g, texture2D(t, v - ca).b);
        if (uFast > .01) { vec3 s = c; for (int i=1;i<4;i++) s += texture2D(t, .5 + q*(1. - float(i)*.022*uFast*smoothstep(.04,.3,r2))).rgb; c = s*.25; }
        c += texture2D(b1, v).rgb*.55 + texture2D(b2, v).rgb*.65;
        float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.10);
        c = c / (1. + max(vec3(0.), c - .82)*.75);
        c *= 1. - r2*.42;
        if (uHollow > .12) {
          vec2 p = vec2(q.x*2., q.y*2.); float b = pow(pow(abs(p.x),3.) + pow(abs(p.y),3.), .3333);
          vec2 s = vec2(q.x*uAsp, q.y);
          float g = n(s*7. + vec2(0., uT*.7))*.55 + n(s*15. - uT*.5)*.28 + n(s*31.+uT)*.12;
          float reach = mix(1.38, .80, smoothstep(.12, 1., uHollow)) - max(0., uHollow - 1.)*1.9;
          float k = b + (g - .5)*.44 - reach;
          float ink = smoothstep(0., .05, k);
          c = mix(c, vec3(.035,.015,.05) + vec3(.55,.10,.24)*smoothstep(.07,.0,k), ink);
          vec2 e = p; e.y /= 1.; vec2 as = vec2(uAsp, 1.);
          float ey = eye(q*as, vec2(-.40*uAsp,.27), .040, .52) + eye(q*as, vec2(-.30*uAsp,.31), .030, .56) + eye(q*as, vec2(.41*uAsp,.10), .044, .66)
            + eye(q*as, vec2(.38*uAsp,-.30), .036, .74) + eye(q*as, vec2(-.42*uAsp,-.18), .042, .82) + eye(q*as, vec2(-.05*uAsp,.12), .11, 1.25);
          c = mix(c, vec3(1.,.90,.72), clamp(ey,0.,1.) * ink);
        }
        c += (h(gl_FragCoord.xy + fract(uT)) - .5)/160.;
        gl_FragColor = vec4(c, 1.);
      }`, { t: { value: null }, b1: { value: null }, b2: { value: null }, uT: { value: 0 }, uHollow: { value: 0 }, uShift: { value: 0 }, uAsp: { value: 1 }, uFast: { value: 0 } });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin); this.q.frustumCulled = false;
    this.s = new THREE.Scene(); this.s.add(this.q); this.cam = new THREE.Camera();
  }
  size(w, h) {
    this.w = w; this.h = h; this.main.setSize(w, h);
    for (const [t, k] of [[this.a, 4], [this.b, 4], [this.c, 12], [this.d, 12]]) t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0));
    this.fin.uniforms.uAsp.value = w / h;
  }
  draw(m, target) { this.q.material = m; this.r.setRenderTarget(target); this.r.render(this.s, this.cam); }
  render(scene, cam) {
    const { r, bright, blur, fin } = this;
    r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    bright.uniforms.t.value = this.main.texture; bright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.draw(bright, this.a);
    const bl = (src, dst, x, y) => { blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(x / src.width, y / src.height); this.draw(blur, dst); };
    bl(this.a, this.b, 1, 0); bl(this.b, this.a, 0, 1); bl(this.a, this.c, 1, 0); bl(this.c, this.d, 0, 1); bl(this.d, this.c, 1, 0); bl(this.c, this.d, 0, 1);
    fin.uniforms.t.value = this.main.texture; fin.uniforms.b1.value = this.a.texture; fin.uniforms.b2.value = this.d.texture;
    this.draw(fin, null);
  }
}
