shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, world_vertex_coords, fog_disabled, cull_disabled;
#include "world.gdshaderinc"
uniform float only = 0.; uniform vec3 col = vec3(1., .42, .10); varying vec3 wp; varying float sd;
void vertex(){ vec3 c = NODE_POSITION_WORLD; float sx = length(MODEL_MATRIX[0].xyz), sy = length(MODEL_MATRIX[1].xyz); sd = fract(c.x*.37) + floor((c.z - w_scroll)*.1); wp = c; vec3 rt = normalize(vec3(INV_VIEW_MATRIX[0].x, 0., INV_VIEW_MATRIX[0].z)); VERTEX = bend(c + rt*(UV.x - .5)*sx + vec3(0., (1. - UV.y)*sy, 0.)); }
void fragment(){ float w = world_at(wp, TIME).x; if (only > .5 && abs(only - 1. - w) > .5) { discard; } vec2 p = vec2(UV.x*2. - 1., 1. - UV.y); float t = TIME*1.9 + sd*7.;
  float n = vn(vec2(p.x*2.2, p.y*2.6 - t))*.6 + vn(vec2(p.x*5., p.y*5. - t*1.8))*.4; p.x += (n - .5)*p.y*1.1; float b = 1. - smoothstep(.0, .62*(1. - p.y*.75) , abs(p.x)); b *= smoothstep(0., .10, p.y)*smoothstep(1., .25, p.y + n*.35);
  ALBEDO = (col*b*2.2 + vec3(1., .8, .45)*pow(b, 4.)*3.) ; ALPHA = 1.; }
