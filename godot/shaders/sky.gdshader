shader_type spatial;
render_mode unshaded, cull_front, depth_draw_never, shadows_disabled, fog_disabled;
#include "world.gdshaderinc"
uniform sampler2D sky_day : filter_linear, repeat_enable; uniform sampler2D sky_night : filter_linear, repeat_enable;
varying vec3 dir;
void vertex(){ dir = VERTEX; }
void fragment(){
  vec3 d = normalize(dir); vec2 W = world_at(d*140., TIME); float w = W.x; vec2 u = pano(d); vec3 c;
  vec3 a = textureLod(sky_day, u, 0.).rgb, b = textureLod(sky_night, u, 0.).rgb; a = a*a*2.1; a *= mix(vec3(1.05, .80, .58), vec3(.80, .92, 1.08), smoothstep(.05, .55, d.y)); b = b*b*.75;
  float g = acos(clamp(dot(d, w_sun), -1., 1.));
  a += vec3(1., .72, .40) * (exp(-g*9.)*1.1 + smoothstep(.040, .030, g)*9.);
  vec3 sx = normalize(cross(vec3(0,1,0), w_sun)), sy = cross(w_sun, sx); vec2 q = vec2(dot(d, sx), dot(d, sy)) / .085; float rr = dot(q, q);
  if (rr < 1.) { float z = sqrt(1. - rr); vec2 s = q*(1.3 - .3*z); float cr = vn(s*2.2+3.)*.55 + vn(s*5.+9.)*.3 + vn(s*13.)*.15; float limb = smoothstep(0., .35, z);
    b = mix(b, vec3(.86, .93, 1.)*mix(.55, 1.45, smoothstep(.30, .62, cr))*limb*1.5, smoothstep(1., .97, rr)); }
  b += vec3(.35, .55, .75)*exp(-g*7.)*.30; c = mix(a, b, w);
  vec4 f = mist(CAMERA_POSITION_WORLD + d*400., CAMERA_POSITION_WORLD, w, 0.); c = mix(f.rgb, c, smoothstep(.015, .20, d.y));
  ALBEDO = c + W.y*edge_colour()*.9;
}
