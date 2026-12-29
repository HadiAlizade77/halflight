shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, world_vertex_coords, fog_disabled, cull_disabled;
#include "world.gdshaderinc"
varying vec3 wp; varying float r;
void vertex(){ vec3 c = NODE_POSITION_WORLD; r = fract(c.x*7.31 + c.y*3.17); c.z = mod(c.z + w_scroll, 50.) - 46.; c.x += sin(TIME*.7 + r*40.)*.7; c.y += sin(TIME*.5 + r*70.)*.5; wp = c;
  float s = mix(.018, .035, r); VERTEX = c + (INV_VIEW_MATRIX[0].xyz*(UV.x - .5) + INV_VIEW_MATRIX[1].xyz*(UV.y - .5))*s*4.; }
void fragment(){ float w = world_at(wp, TIME).x, d = length(UV - .5)*2.; if (d > 1.) { discard; }
  ALBEDO = mix(vec3(1., .75, .4)*smoothstep(1., .2, d)*.35, vec3(.25, 1., .65)*(pow(1. - d, 3.)*3. + smoothstep(.3, .1, d)*2.)*(.4 + .6*sin(TIME*2.5 + r*90.)), w); ALPHA = 1.; }
