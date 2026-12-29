shader_type canvas_item;
uniform float hollow = 0.; uniform float asp = .45; uniform float shift = 0.; uniform vec3 shift_col = vec3(1.);
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float eye(vec2 p, vec2 c, float s, float k, float t){ vec2 q = (p-c)/s; float o = smoothstep(k, k+.08, hollow)*(1. - step(.97, sin(t*1.3 + c.x*40.))); q.y = q.y*2.1/max(o, .01) + q.x*q.x*.3; return smoothstep(1., .75, length(q))*smoothstep(.10, .22, abs(q.x))*step(.02, o); }
void fragment(){
  vec2 q = UV - .5; float ink = 0.; vec3 c = vec3(0.);
  if (hollow > .1) {
    vec2 p = q*2., s = vec2(q.x*asp, q.y); float b = pow(pow(abs(p.x), 3.) + pow(abs(p.y), 3.), .3333), t = TIME;
    vec2 wv = vec2(n(s*4. + t*.3), n(s*4. - t*.25))*1.4; float g = n(s*6. + wv + vec2(0., t*.5))*.55 + n(s*14. + wv*2. - t*.4)*.3 + n(s*32. + t)*.15;
    float k = b + (g - .5)*.62 - mix(1.42, .84, smoothstep(.1, 1., hollow)) + max(0., hollow - 1.)*1.9; ink = smoothstep(-.10, .16, k)*.97;
    c = mix(vec3(.05, .012, .018), vec3(.006, .004, .008), smoothstep(0., .2, k)); c += vec3(.30, .04, .02)*smoothstep(.10, .0, abs(k))*n(s*20. + t*2.)*.6;
    float e = eye(s, vec2(-.38*asp, -.27), .030, .52, t) + eye(s, vec2(-.29*asp, -.255), .022, .52, t) + eye(s, vec2(.42*asp, -.08), .030, .66, t) + eye(s, vec2(.33*asp, -.07), .022, .66, t) + eye(s, vec2(-.42*asp, .22), .030, .80, t) + eye(s, vec2(-.33*asp, .235), .022, .80, t);
    c += vec3(1., .42, .10)*e*1.2;
  }
  float v = dot(q, q)*.55; COLOR = vec4(mix(shift_col*shift, c, ink), max(max(ink, v*.6), shift*.35));
}
