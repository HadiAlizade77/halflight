shader_type spatial;
render_mode world_vertex_coords, ambient_light_disabled, cull_disabled;
#include "world.gdshaderinc"
uniform sampler2D t_alb : source_color, filter_linear_mipmap_anisotropic, repeat_enable, hint_default_white;
uniform sampler2D t_nrm : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D t_arm : filter_linear_mipmap, repeat_enable, hint_default_white;
uniform sampler2D t_moss : source_color, filter_linear_mipmap, repeat_enable;
uniform vec3 tint = vec3(1.); uniform vec3 tint_night = vec3(.80, .92, .95);
uniform float uv_scale = 1.; uniform float rough = 1.; uniform float metal = 1.; uniform float moss = 0.;
uniform float only = 0.;      // 0 both worlds, 1 day, 2 night
uniform bool ghost = false;   // show an outline from the other world
uniform float cut = 0.; uniform float sway = 0.; uniform float leaf = 0.; uniform float flash = 0.;
uniform vec3 glow_day = vec3(0.); uniform vec3 glow_night = vec3(0.); uniform float glow_tex = 0.;
varying vec3 wp; varying float vw; varying vec4 vc;

void vertex(){
  wp = VERTEX; vc = COLOR;
  if (sway > 0.) { float k = sway * max(0., VERTEX.y - NODE_POSITION_WORLD.y); VERTEX.x += sin(TIME*1.6 + wp.z*.4 + wp.y*.7)*k; VERTEX.z += cos(TIME*1.3 + wp.x*.5)*k*.6; }
  VERTEX = bend(VERTEX);
}
void fragment(){
  vec2 W = world_at(wp, TIME); float w = W.x; vw = w;
  vec3 cam = CAMERA_POSITION_WORLD; float nv = max(dot(NORMAL, VIEW), 0.);
  bool other = only > .5 && abs(only - 1. - w) > .5;
  if (other) {
    if (!ghost) { discard; }
    float d = distance(wp, cam), k = pow(1. - nv, 2.2)*.75 + smoothstep(.86, 1., sin(wp.y*5. + wp.z*2. - TIME*2.5))*.35 + .035;
    if (h21(floor(FRAGCOORD.xy*.5) + floor(TIME*12.)*.37) > k || d > 70.) { discard; }
    ALBEDO = vec3(0.); ROUGHNESS = 1.; SPECULAR = 0.; EMISSION = mix(vec3(1.5, .72, .25), vec3(.25, 1.25, 1.05), only - 1.) * (.5 + k) * (1. - smoothstep(35., 70., d));
  } else {
    vec2 uv = UV * uv_scale; vec4 al = texture(t_alb, uv); if (cut > 0. && al.a < cut) { discard; }
    vec3 arm = texture(t_arm, uv).rgb, nm; nm.xy = texture(t_nrm, uv).xy*2. - 1.; nm.z = sqrt(max(0., 1. - dot(nm.xy, nm.xy)));
    if (!FRONT_FACING) nm.z = -nm.z;
    vec3 gn = (INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz; NORMAL = normalize(TANGENT*nm.x + BINORMAL*nm.y + NORMAL*nm.z);
    vec3 N = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz), V = normalize(cam - wp);
    vec3 a = al.rgb * tint * mix(vec3(1.), tint_night, w) * mix(.72, 1.18, vc.r); float r = clamp(arm.g * rough, .05, 1.), m = arm.b * metal, ao = arm.r * vc.g;
    vec3 lp = vec3(wp.xy, wp.z - w_scroll); vec3 em = al.rgb * mix(glow_day, glow_night, w) * (glow_tex > .5 ? 1. : vc.b);
    if (moss > 0.) {
      float n = vn(lp.xz*.55 + lp.y*.4)*.6 + vn(lp.xz*2.3 - lp.y)*.28 + vn(lp.xz*7.)*.12;
      float k = smoothstep(.62, .80, gn.y*.26 + n*.62 + (1. - al.g)*.16 + mix(-.10, .13, w)) * moss;
      vec2 mu = abs(gn.y) > .5 ? lp.xz : (abs(gn.x) > .5 ? lp.zy : lp.xy); vec3 mc = texture(t_moss, mu*.45).rgb;
      a = mix(a, mc*mix(vec3(.95, 1.02, .62), vec3(.42, .78, .52), w), k); r = mix(r, .95, k); ao *= mix(1., .85, k);
      float sp = smoothstep(.83, .93, vn(lp.xz*4.6 + lp.y*3.7)) * k * w; em += sp * vec3(.05, .85, .55) * (.55 + .45*sin(TIME*1.3 + lp.x*3. + lp.z*2.));
    }
    r = mix(r, r*.62, w * (1. - moss*.3));  // the night is wet
    ALBEDO = a; ROUGHNESS = r; METALLIC = m; SPECULAR = .5;
    vec3 F0 = mix(vec3(.04), a, m), F = F0 + (max(vec3(1. - r), F0) - F0) * pow(1. - max(dot(N, V), 0.), 5.);
    vec3 R = reflect(-V, N); vec3 rf = mix(reflected(R, w), irradiance(R, w), r) * smoothstep(-.5, .3, R.y + .15);
    EMISSION = (a*(1. - m)*irradiance(N, w)*ao*1.05 + rf*F*ao*mix(1., .8, r)) + em + W.y*edge_colour()*2.2 + flash*vec3(1.);
  }
  FOG = mist(wp, cam, w, TIME); if (other) FOG.a *= .6;
  BACKLIGHT = vec3(leaf);
}
void light(){
  vec3 c = LIGHT_IS_DIRECTIONAL ? sun_colour(vw) : LIGHT_COLOR * mix(.12, 1., vw); float nl = dot(NORMAL, LIGHT), a = ATTENUATION, r2 = ROUGHNESS*ROUGHNESS;
  float dif = clamp(nl, 0., 1.); DIFFUSE_LIGHT += c * a * (dif + leaf * clamp(-nl*.8 + .25, 0., 1.)) * (1. - METALLIC) * .55;
  vec3 h = normalize(VIEW + LIGHT); float nh = max(dot(NORMAL, h), 0.), lh = max(dot(LIGHT, h), 0.), d = nh*nh*(r2*r2 - 1.) + 1.00001, sp = r2*r2 / (d*d*max(.1, lh*lh)*(ROUGHNESS*4. + 2.));
  SPECULAR_LIGHT += c * a * dif * min(sp, 24.) * mix(vec3(.04), ALBEDO, METALLIC);
}
