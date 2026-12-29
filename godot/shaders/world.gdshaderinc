// Shared by every material: which world a point is in, the bridge's curve, and the light and mist of both worlds.
global uniform float w_old; global uniform float w_new; global uniform float w_r; global uniform vec3 w_o;
global uniform float w_half; global uniform vec2 w_bend; global uniform float w_scroll; global uniform vec3 w_sun;
uniform sampler2D irr_day : filter_linear, repeat_enable; uniform sampler2D irr_night : filter_linear, repeat_enable;
uniform sampler2D ref_day : filter_linear, repeat_enable; uniform sampler2D ref_night : filter_linear, repeat_enable;

float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
vec2 world_at(vec3 p, float t){
  float w = w_new, e = 0.;
  if (w_r < 9000.) {
    float d = length(p - w_o);
    d += (vn(p.xz*.8 + t) + vn(p.xy*1.1 - t) - 1.) * min(2.6, .4 + w_r*.06) + (vn(p.xz*3.1) - .5)*.5;
    w = d < w_r ? w_new : w_old; e = exp(-abs(d - w_r) * 3. / (1. + w_r*.07));
  }
  if (w_half > .5) { float a = sin(p.z*.2 + p.y*.42 + p.x*.33 + t*2.) + (vn(p.xy*.8+t)-.5)*.8; w = step(0., a); e = max(e, smoothstep(.10, 0., abs(a)) * .6); }
  return vec2(w, e);
}
vec3 bend(vec3 p){ float d = max(0., 2. - p.z); p.y -= d*d*w_bend.y; p.x += d*d*w_bend.x; return p; }
vec2 pano(vec3 d){ return vec2(atan(d.x, -d.z) / 6.2831853 + .5, acos(clamp(d.y, -1., 1.)) / 3.14159265); }
vec3 irradiance(vec3 n, float w){ vec2 u = pano(n); vec3 a = textureLod(irr_day, u, 0.).rgb, b = textureLod(irr_night, u, 0.).rgb; return mix(a*a*vec3(1.35, 1.18, 1.05), b*b*.25, w); }
vec3 reflected(vec3 d, float w){ vec2 u = pano(d); vec3 a = textureLod(ref_day, u, 0.).rgb, b = textureLod(ref_night, u, 0.).rgb; return mix(a*a*1.25, b*b*.20, w); }
vec3 sun_colour(float w){ return mix(vec3(4.3, 2.55, 1.15), vec3(.40, .64, .98), w); }
// mist: thicker with distance and down in the gorge, glowing towards the sun or moon
vec4 mist(vec3 p, vec3 cam, float w, float t){
  vec3 v = p - cam; float d = length(v); v /= d; float f = 1. - exp(-pow(d * mix(.0082, .0100, w), 1.7));
  float low = max(0., -4.5 - p.y); f = 1. - (1. - f) * exp(-low * (.055 + .04 * vn(p.xz*.05 + t*.05)));
  vec3 c = reflected(normalize(vec3(v.x, max(v.y, .03) + .05, v.z)), w); float s = max(dot(v, w_sun), 0.);
  c = c * mix(vec3(.92,.66,.46), vec3(.50,.58,.62), w) + sun_colour(w) * (pow(s, 5.)*mix(.055, .035, w) + pow(s, 40.)*mix(.12, .10, w));
  return vec4(c, clamp(f, 0., 1.));
}
vec3 edge_colour(){ return mix(vec3(1., .55, .18), vec3(.2, .95, .75), w_new); }
