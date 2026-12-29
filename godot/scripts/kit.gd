class_name Kit extends RefCounted
## Builds everything you see: worn stone blocks, wood, roots, and the scanned models, all using the two-world material.

static var _mats := {}
static var _models := {}
static var _maps := {}
const TL := 6.0
const LW := 2.25

static func maps(m: ShaderMaterial) -> ShaderMaterial:
	for k in ["irr_day", "irr_night", "ref_day", "ref_night"]: m.set_shader_parameter(k, load("res://sky/%s.png" % k))
	return m
static func fx(shader: String, params := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new(); m.shader = load("res://shaders/%s.gdshader" % shader); maps(m)
	for k in params: m.set_shader_parameter(k, params[k])
	return m
static func mat(id: String, tex: String, params := {}, only := 0) -> ShaderMaterial:
	var key := "%s/%d" % [id, only]
	if not _mats.has(key):
		var m := fx("dual_leaf" if params.has("cut") else "dual", params); m.set_shader_parameter("t_moss", load("res://tex/mossy_rock_d.jpg"))
		if tex != "": m.set_shader_parameter("t_alb", load("res://tex/%s_d.jpg" % tex)); m.set_shader_parameter("t_nrm", load("res://tex/%s_n.jpg" % tex)); m.set_shader_parameter("t_arm", load("res://tex/%s_a.jpg" % tex))
		m.set_shader_parameter("only", float(only)); m.set_shader_parameter("ghost", only > 0); _mats[key] = m
	return _mats[key]
static func slab_mat(o := 0) -> ShaderMaterial: return mat("slab", "rock_pitted_mossy", {"moss": .75, "tint": Vector3(.92, .84, .74), "rough": .95}, o)
static func wall_mat(o := 0) -> ShaderMaterial: return mat("wall", "rock_pitted_mossy", {"moss": .95, "tint": Vector3(.60, .56, .52), "uv_scale": .8}, o)
static func pier_mat(o := 0) -> ShaderMaterial: return mat("pier", "japanese_stone_wall", {"moss": 1.0, "tint": Vector3(1.05, .95, .85)}, o)
static func wood_mat(o := 0) -> ShaderMaterial: return mat("wood", "old_planks_02", {"tint": Vector3(1.5, 1.15, .85), "rough": .95}, o)
static func root_mat(o := 0) -> ShaderMaterial: return mat("root", "rock_face_03", {"moss": .8, "tint": Vector3(.50, .40, .34), "glow_night": Vector3(.1, 1.6, 1.0)}, o)
static func thorn_mat(o := 0) -> ShaderMaterial: return mat("thorn", "rock_face_03", {"tint": Vector3(.30, .17, .20), "rough": .7, "glow_night": Vector3(9., .5, 1.2)}, o)
static func bronze_mat(o := 0) -> ShaderMaterial: return mat("bronze", "", {"tint": Vector3(.62, .40, .18), "rough": .42}, o)

# ---------- shapes ----------
static func block(st: SurfaceTool, xf: Transform3D, size: Vector3, bevel := .05, uvs := .5, worn := .02, glow := 0.0) -> void:
	var h := size * .5; bevel = minf(bevel, minf(h.x, minf(h.y, h.z)) * .9); var off := Vector2(randf() * 9, randf() * 9); var shade := randf()
	for a in 3:
		var b := (a + 1) % 3; var c := (a + 2) % 3
		for s in [-1.0, 1.0]:
			var v: Array[Vector3] = []; var n: Array[Vector3] = []
			for i in 4:
				for j in 4:
					var p := Vector3.ZERO; p[a] = s * h[a]; p[b] = [-h[b], -h[b] + bevel, h[b] - bevel, h[b]][i]; p[c] = [-h[c], -h[c] + bevel, h[c] - bevel, h[c]][j]
					var q := p.clamp(-h + Vector3.ONE * bevel, h - Vector3.ONE * bevel); var d := (p - q).normalized(); p = q + d * bevel
					if worn > 0: var k := (p * 97.0).round(); p -= d * worn * absf(sin(k.dot(Vector3(12.99, 78.23, 37.72)) + shade * 50) * 1.6 - .5)
					v.append(p); n.append(d)
			for i in 3:
				for j in 3:
					var o := [i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + j + 1, i * 4 + j + 1]; var order := [0, 2, 1, 0, 3, 2] if s > 0 else [0, 1, 2, 0, 2, 3]
					for k in order:
						var p: Vector3 = v[o[k]]; var uv := Vector2(p.z, -p.y) if a == 0 else Vector2(p.x, p.z) if a == 1 else Vector2(p.x, -p.y)
						st.set_color(Color(shade, lerpf(.45, 1., smoothstep(-h.y, h.y * .6, p.y)), glow)); st.set_uv(uv * uvs + off); st.set_normal((xf.basis * n[o[k]]).normalized()); st.add_vertex(xf * p)
static func tube(st: SurfaceTool, pts: Array, r0: float, r1: float, uvs := .6, glow := 0.0, sides := 7) -> void:
	var rings: Array = []; var L := 0.0; var shade := randf()
	for i in pts.size():
		var dir: Vector3 = (pts[mini(i + 1, pts.size() - 1)] - pts[maxi(i - 1, 0)]).normalized(); var u := dir.cross(Vector3(.3, .2, 1)).normalized(); var w := dir.cross(u); var f := float(i) / (pts.size() - 1); var ring: Array = []
		if i > 0: L += (pts[i] - pts[i - 1]).length()
		for k in sides + 1: var an := TAU * k / sides; var n := u * cos(an) + w * sin(an); ring.append([pts[i] + n * lerpf(r0, r1, f) * (1 + .18 * sin(an * 3 + i)), n, Vector2(float(k) / sides * 1.2, L * uvs), f])
		rings.append(ring)
	for i in rings.size() - 1:
		for k in sides:
			for q in [rings[i][k], rings[i + 1][k], rings[i + 1][k + 1], rings[i][k], rings[i + 1][k + 1], rings[i][k + 1]]: st.set_color(Color(shade, 1, glow * smoothstep(.55, 1., q[3]))); st.set_uv(q[2]); st.set_normal(q[1]); st.add_vertex(q[0])
static func begin() -> SurfaceTool: var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES); return st
static func at(x: float, y: float, z: float, ry := 0.0, rz := 0.0, rx := 0.0) -> Transform3D: return Transform3D(Basis.from_euler(Vector3(rx, ry, rz)), Vector3(x, y, z))
static func finish(parts: Array) -> ArrayMesh: # [[SurfaceTool, material], ...]
	var m := ArrayMesh.new()
	for q in parts: var st: SurfaceTool = q[0]; st.index(); st.generate_tangents(); st.commit(m); m.surface_set_material(m.get_surface_count() - 1, q[1])
	return m
static func show_mesh(m: Mesh, shadow := true) -> MeshInstance3D:
	var i := MeshInstance3D.new(); i.mesh = m; i.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; i.extra_cull_margin = 60; return i

# ---------- scanned models ----------
static func skin(id: String, src: Material, params: Dictionary, only: int) -> ShaderMaterial:
	var key := "%s/%s/%d" % [id, src.resource_name if src else "", only]
	if not _mats.has(key):
		var s := src as BaseMaterial3D; var leafy := params.has("cut") and not (s.resource_name.contains("trunk") or s.resource_name.contains("branch")); var p := params.duplicate()
		if not leafy: for k in ["cut", "leaf"]: p.erase(k)
		var m := fx("dual_leaf" if leafy else "dual", p); m.set_shader_parameter("t_moss", load("res://tex/mossy_rock_d.jpg"))
		if s.albedo_texture: m.set_shader_parameter("t_alb", s.albedo_texture)
		if s.normal_texture: m.set_shader_parameter("t_nrm", s.normal_texture)
		if s.roughness_texture: m.set_shader_parameter("t_arm", s.roughness_texture)
		if not s.metallic_texture: m.set_shader_parameter("metal", 0.0)
		m.set_shader_parameter("only", float(only)); m.set_shader_parameter("ghost", only > 0); _mats[key] = m
	return _mats[key]
static func model(id: String, part: int, size: float, axis: String, params := {}, only := 0, shadow := true) -> Node3D:
	if not _models.has(id):
		var root: Node3D = load("res://models/%s/%s.gltf" % [id, id]).instantiate(); var list: Array = []
		for n in root.find_children("*", "MeshInstance3D", true, false):
			var x: Transform3D = n.transform; var q := n.get_parent()
			while q and q != root and q is Node3D: x = q.transform * x; q = q.get_parent()
			list.append([n.mesh, x])
		root.free(); _models[id] = list
	var e: Array = _models[id][part % _models[id].size()]; var box: AABB = e[1] * e[0].get_aabb(); var k := size / (box.size.y if axis == "y" else maxf(box.size.x, box.size.z)); var c := box.get_center()
	var hold := Node3D.new(); var i := show_mesh(e[0], shadow); i.transform = Transform3D(Basis.from_scale(Vector3.ONE * k), Vector3.ZERO) * Transform3D(Basis(), Vector3(-c.x, -box.position.y, -c.z)) * e[1]; hold.add_child(i)
	for s in e[0].get_surface_count(): i.set_surface_override_material(s, skin(id, e[0].surface_get_material(s), params, only))
	return hold
static func flame(w: float, h: float, only := 0, col := Vector3(1., .42, .10)) -> MeshInstance3D:
	var q := QuadMesh.new(); q.size = Vector2.ONE; q.material = mat_flame(only, col); var i := show_mesh(q, false); i.scale = Vector3(w, h, 1); return i
static func mat_flame(only: int, col: Vector3) -> ShaderMaterial:
	var key := "flame%d%s" % [only, col]
	if not _mats.has(key): _mats[key] = fx("flame", {"only": float(only), "col": col})
	return _mats[key]

# ---------- bridge ----------
static func tile(kind: int, v: int) -> ArrayMesh:
	seed(77 + v * 13 + kind); var a := begin(); var b := begin()
	if kind == 0:
		block(a, at(0, -.62, 0), Vector3(7.6, .5, TL + .02), .02, .4, 0)
		for l in 3:
			var z := -TL / 2
			while z < TL / 2 - .05:
				var d := minf(randf_range(.9, 1.7), TL / 2 - z)
				if TL / 2 - z - d < .6: d = TL / 2 - z
				var x := (l - 1) * LW; var cutx := randf_range(-.35, .35) if randf() < .55 else 9.0
				if cutx > 2: block(a, at(x, -.20 + randf_range(-.018, .012), z + d / 2, randf_range(-.012, .012), randf_range(-.008, .008)), Vector3(LW - .05, .4, d - .05), .045, .42, .03)
				else:
					var w1 := LW / 2 + cutx; block(a, at(x - LW / 2 + w1 / 2, -.20 + randf_range(-.02, .012), z + d / 2, randf_range(-.015, .015)), Vector3(w1 - .05, .4, d - .05), .045, .42, .03); block(a, at(x + LW / 2 - (LW - w1) / 2, -.20 + randf_range(-.02, .012), z + d / 2), Vector3(LW - w1 - .05, .4, d - .05), .045, .42, .03)
				z += d
		for s in [-1, 1]:
			var z := -TL / 2
			while z < TL / 2 - .05:
				var d := minf(randf_range(1.0, 1.9), TL / 2 - z); var hh: float = [.34, .72, .78, .75, .5][randi() % 5]
				block(b, at(s * 3.72, hh / 2 - .25, z + d / 2, randf_range(-.03, .03), randf_range(-.02, .02)), Vector3(.62, hh + .5, d - .04), .06, .45, .05)
				if hh > .7 and randf() < .75: block(b, at(s * 3.72, hh + .07, z + d / 2, randf_range(-.03, .03)), Vector3(.80, .16, d - .02), .04, .45, .03)
				z += d
			block(b, at(s * 3.5, -1.5, 0), Vector3(.7, 1.6, TL), .04, .4, .0)
		return finish([[a, slab_mat()], [b, wall_mat()]])
	if kind == 1: # planks laid over the broken span: only there by day
		for i in 15: block(a, at(randf_range(-.07, .07), -.07 + randf_range(-.015, .015), -TL / 2 + (i + .5) * TL / 15, randf_range(-.02, .02), randf_range(-.01, .01)), Vector3(6.7 + randf_range(-.3, .3), .10, TL / 15 - .035), .015, .5, .008)
		for s in [-1, 1]:
			block(a, at(s * 2.4, -.26, 0), Vector3(.28, .28, TL), .03, .5, .01); block(a, at(s * 3.3, .4, -1.5), Vector3(.14, 1.1, .14), .02, .5, .01); block(a, at(s * 3.3, .4, 1.5), Vector3(.14, 1.1, .14), .02, .5, .01)
			var r := []; for i in 9: var f := i / 8.0; r.append(Vector3(s * 3.3, .84 - .16 * sin(fmod(f * 2 + .5, 1.) * PI), (f - .5) * TL))
			tube(b, r, .035, .035, 2.)
		return finish([[a, wood_mat(1)], [b, wood_mat(1)]])
	for i in 13: # living roots grown across the gap: only there at night
		var pts := []; var x := lerpf(-3.2, 3.2, i / 12.0); var ph := randf() * 6
		for k in 9: var f := k / 8.0; pts.append(Vector3(x + sin(f * PI * 2 + ph) * .28 * sin(f * PI), -.16 + cos(f * TAU + ph) * .06 * sin(f * PI), (f - .5) * TL))
		tube(a, pts, .19, .19, .5, 0, 8)
	for i in 9:
		var pts := []; var z := lerpf(-2.7, 2.7, i / 8.0); var ph := randf() * 6
		for k in 9: var f := k / 8.0; pts.append(Vector3((f - .5) * 6.9, -.06 + cos(f * 12 + ph) * .06, z + sin(f * 5 + ph) * .22))
		tube(a, pts, .085, .06, .5, 1.0, 6)
	for s in [-1, 1]:
		var pts := []; for k in 11: var f := k / 10.0; pts.append(Vector3(s * 3.35 + sin(f * TAU) * .1, .30 + .16 * sin(f * TAU * 2), (f - .5) * TL))
		tube(a, pts, .11, .11, .5, 0, 7)
	return finish([[a, root_mat(2)]])
static func pier() -> ArrayMesh:
	var a := begin(); block(a, at(0, -13, 0), Vector3(5.2, 22, 2.6), .1, .3, 0); block(a, at(0, -2.4, 0), Vector3(6.8, 1.3, 3.8), .12, .3, .04); return finish([[a, pier_mat()]])

# ---------- obstacles and gates ----------
static func pillars(a: SurfaceTool, hgt: float, x: float, w: float) -> void:
	for s in [-1, 1]:
		var y := -.3; block(a, at(s * x, hgt / 2, 0), Vector3(w * .8, hgt, w * .9), .02, .45, 0)
		while y < hgt: var h := randf_range(.75, 1.15); block(a, at(s * x + randf_range(-.03, .03), y + h / 2, randf_range(-.03, .03), randf_range(-.04, .04)), Vector3(w * randf_range(.95, 1.05), h - .02, w * 1.15), .07, .45, .05); y += h
		block(a, at(s * x, y + .14, 0), Vector3(w * 1.35, .3, w * 1.5), .06, .45, .04)
static func arch(v: int) -> Node3D:
	seed(900 + v); var n := Node3D.new(); var a := begin(); pillars(a, 5.4, 4.75, 1.05)
	var x := -5.9
	while x < 5.8: var w := minf(randf_range(1.6, 2.6), 5.9 - x); block(a, at(x + w / 2, 6.55, randf_range(-.03, .03), randf_range(-.01, .01)), Vector3(w - .03, .95, 1.35), .08, .45, .05); x += w
	block(a, at(0, 6.5, 0), Vector3(11.2, .7, 1.0), .02, .45, 0); block(a, at(0, 7.22, 0, 0, .004), Vector3(9.4, .42, 1.7), .08, .45, .05)
	if v != 1: block(a, at(.1, 7.95, 0), Vector3(5.2, 1.05, 1.0), .1, .45, .07)
	n.add_child(show_mesh(finish([[a, wall_mat()]])))
	for s in [-1, 1]:
		var l := model("wooden_lantern_01", 0, .62, "y", {}); l.position = Vector3(s * 3.45, 4.75, 0); n.add_child(l); var rope := begin(); tube(rope, [Vector3(s * 3.45, 6.1, 0), Vector3(s * 3.45, 5.35, 0)], .018, .018); n.add_child(show_mesh(finish([[rope, wood_mat()]]), false))
		var f := flame(.34, .52); f.position = Vector3(s * 3.45, 4.80, 0); n.add_child(f)
	var g := begin(); for i in 9:
		var gx := randf_range(-4.6, 4.6); var L := randf_range(.8, 2.4); if absf(gx) < 3.2: L *= .55
		var p := []; for k in 6: p.append(Vector3(gx + sin(k * 1.3 + i) * .07, 6.1 - L * k / 5.0, .5 + sin(k + i) * .06))
		tube(g, p, .04, .012, .6, 1.0, 5)
	n.add_child(show_mesh(finish([[g, root_mat()]]))); return n
static func thing(key: String, v: int) -> Node3D:
	seed(hash(key) + v * 31); var n := Node3D.new(); var a := begin(); var b := begin()
	match key:
		"block":
			if v % 3 == 0: var m := model("boulder_01", 0, 2.35, "x", {"moss": .9}); m.scale.y = 2.75 / maxf(.1, _height("boulder_01", 2.35)); m.rotation.y = randf() * TAU; n.add_child(m)
			elif v % 3 == 1:
				block(a, at(0, .42, 0, .04), Vector3(1.6, .84, 1.35), .07, .5, .05); block(a, at(0, .96, 0), Vector3(1.35, .26, 1.15), .05, .5, .03); n.add_child(show_mesh(finish([[a, wall_mat()]])))
				var m := model("concrete_cat_statue", 0, 1.85, "y", {"moss": .55, "tint": Vector3(1.1, 1., .9)}); m.position.y = 1.06; n.add_child(m)
			else:
				var y := -.05; for i in 4: var h := randf_range(.62, .85); block(a, at(randf_range(-.07, .07), y + h / 2, randf_range(-.05, .05), randf_range(-.25, .25), randf_range(-.03, .03)), Vector3(1.45 - i * .06, h, 1.25 - i * .05), .08, .5, .07); y += h
				n.add_child(show_mesh(finish([[a, wall_mat()]])))
				for i in 2: var m := model("rock_moss_set_01", i, .8, "x", {"moss": .5}); m.position = Vector3(-.8 + i * 1.6, -.04, .5); n.add_child(m)
		"block0":
			for q in [[0, .5, 0, .1, 1.5, 1.0], [-.05, 1.45, 0, -.15, 1.3, .9], [.08, 2.3, 0, .3, 1.1, .8]]:
				block(a, at(q[0], q[1], q[2], q[3]), Vector3(q[4], q[5], q[4] * .8), .02, .6, .01)
				for s in [-1, 1]: for u in [-1, 1]: block(b, at(q[0], q[1], q[2], q[3]) * at(s * q[4] * .47, 0, u * q[4] * .37), Vector3(.13, q[5] + .05, .13), .015, .6, 0)
				for s in [-1, 1]: block(b, at(q[0], q[1], q[2], q[3]) * at(0, s * q[5] * .44, q[4] * .40), Vector3(q[4], .12, .06), .012, .6, 0)
			n.add_child(show_mesh(finish([[a, wood_mat(1)], [b, wood_mat(1)]])))
		"block1":
			var m := model("stone_fire_pit", 0, 2.1, "x", {"moss": .3}, 2); n.add_child(m)
			for q in [[0, .1, 1.9, 3.0], [-.4, .25, 1.2, 2.0], [.42, .2, 1.2, 2.3]]: var f := flame(q[2], q[3], 2); f.position = Vector3(q[0], .12, q[1]); n.add_child(f)
			for i in 5: var an := i * 1.3; tube(a, [Vector3(cos(an) * .7, .15, sin(an) * .7), Vector3(-cos(an) * .15, .85, -sin(an) * .15)], .09, .06)
			n.add_child(show_mesh(finish([[a, wood_mat(2)]])))
		"bar":
			var m := model("dead_tree_trunk_02", 0, 2.5, "x", {"moss": .7}); var h := _height("dead_tree_trunk_02", 2.5); m.scale = Vector3(1, .82 / maxf(h, .1), 1.4); n.add_child(m); m.rotation.y = randf_range(-.08, .08) + (PI if v % 2 else 0.0)
			for i in 3: var r := model("rock_moss_set_02", i + v, randf_range(.45, .75), "x", {"moss": .5}); r.position = Vector3(-.8 + i * .8, -.04, .32 * (1 if i % 2 else -1)); n.add_child(r)
		"beam":
			for s in [-1, 1]: block(a, at(s * .98, .62, 0, randf_range(-.05, .05)), Vector3(.26, 1.3, .5), .04, .5, .03)
			block(a, at(0, 1.62, 0, .0, .012), Vector3(2.24, .66, .72), .07, .5, .05); block(a, at(-.42, 2.24, 0, .03), Vector3(1.3, .56, .66), .07, .5, .05); block(a, at(.70, 2.20, 0, -.05), Vector3(.86, .48, .62), .07, .5, .05); block(a, at(0, 2.68, 0, .02, -.02), Vector3(2.0, .36, .78), .06, .5, .05)
			n.add_child(show_mesh(finish([[a, wall_mat()]])))
			for i in 7: var p := []; var gx := -1.0 + i * .33; var L := randf_range(.15, .42); for k in 4: p.append(Vector3(gx + sin(k + i) * .03, 1.32 - L * k / 3.0 + .05, .3)); tube(b, p, .025, .008, .6, 1.0, 5)
			n.add_child(show_mesh(finish([[b, root_mat()]]), false))
		"gate0", "gate1":
			pillars(a, 4.6, 4.15, 1.0); block(a, at(-2.4, 5.55, 0), Vector3(5.3, 1.0, 1.3), .08, .45, .05); block(a, at(2.75, 5.55, .02), Vector3(5.0, 1.0, 1.3), .08, .45, .05); block(a, at(0, 5.5, 0), Vector3(9.4, .75, 1.0), .02, .45, 0); block(a, at(0, 6.25, 0), Vector3(8.6, .4, 1.6), .07, .45, .05)
			n.add_child(show_mesh(finish([[a, wall_mat()]])))
			if key == "gate0":
				var w := begin(); for s in [-1, 1]:
					for i in 7: block(w, at(s * (.27 + i * .5), 2.5, randf_range(-.015, .015)), Vector3(.485, 5.0, .26), .02, .45, .012)
					for y in [.6, 2.5, 4.3]: block(b, at(s * 1.78, y, .15), Vector3(3.45, .26, .06), .012, 1, .004); for i in 6: block(b, at(s * (.4 + i * .56), y, .20), Vector3(.12, .12, .08), .035, 1, 0)
					var ring := []; for k in 17: var an := TAU * k / 16; ring.append(Vector3(s * .62 + cos(an) * .26, 2.0 + sin(an) * .26, .26)); 
					tube(b, ring, .035, .035, 1, 0, 6)
				n.add_child(show_mesh(finish([[w, wood_mat(1)], [b, bronze_mat(1)]])))
			else:
				var w := begin(); for i in 17:
					var x0 := lerpf(-3.7, 3.7, i / 16.0); var x1 := clampf(x0 + randf_range(-2.6, 2.6), -3.6, 3.6); var ph := randf() * 6; var p := []; var top := randf_range(3.6, 5.1); var zz := randf_range(-.4, .4)
					for k in 12: var f := k / 11.0; p.append(Vector3(lerpf(x0, x1, f) + sin(f * 6 + ph) * .35, -.2 + top * f, zz + cos(f * 7 + ph) * .28))
					tube(w, p, randf_range(.13, .24), .05, .5, 0, 7)
					for k in range(1, 11): var q: Vector3 = p[k]; var dr := Vector3(randf_range(-1, 1), randf_range(-.2, 1), randf_range(.1, 1)).normalized(); tube(w, [q + dr * .08, q + dr * randf_range(.3, .55)], .05, .003, .5, 1.0, 5)
				n.add_child(show_mesh(finish([[w, thorn_mat(2)]])))
	return n
static func _height(id: String, size: float) -> float: var e: Array = _models[id][0]; var b: AABB = e[1] * e[0].get_aabb(); return b.size.y * size / maxf(b.size.x, b.size.z)

# ---------- scenery ----------
const LEAF := {"cut": .22, "leaf": .55, "sway": .035, "rough": .9, "tint_night": Vector3(.35, .75, .80)}
static func scene(key: String, v: int) -> Node3D:
	seed(hash(key) + v * 17); var n := Node3D.new()
	match key:
		"cliff":
			var id: String = ["namaqualand_cliff_01", "rock_face_01", "rock_face_02", "mountainside"][v % 4]; var m := model(id, 0, randf_range(34, 46), "x", {"moss": 1.0, "tint": Vector3(.95, .88, .80)}, 0, false); m.scale.y = randf_range(1.0, 1.35); n.add_child(m)
		"isle":
			var m := model("boulder_01", 0, randf_range(9, 12), "x", {"moss": 1.0}, 0, false); m.scale.y = 1.1; m.position.y = -8.2; n.add_child(m)
			var t := model("jacaranda_tree", 0, randf_range(8.5, 11.5), "y", LEAF, 0, false); t.position.y = -1.2; t.rotation.y = randf() * TAU; n.add_child(t)
			for i in 6: var an := i * 1.05; var f := model(["fern_02", "anthurium_botany_01"][i % 2], i, randf_range(1.6, 2.6), "x", LEAF, 0, false); f.position = Vector3(cos(an) * 2.6, -1.0 - absf(sin(an)) * .5, sin(an) * 2.2); n.add_child(f)
		"plant":
			for i in 2 + v % 2: var f := model(["fern_02", "anthurium_botany_01", "nettle_plant", "calathea_orbifolia_01"][(i + v) % 4], i + v, randf_range(.7, 1.25), "x", LEAF, 0, v % 2 == 0); f.position = Vector3(randf_range(-.15, .25), randf_range(-.05, .15), i * .7 - .5); f.rotation = Vector3(0, randf() * TAU, 0); n.add_child(f)
		"cat":
			var a := begin(); block(a, at(0, -.3, 0), Vector3(1.5, 2.6, 1.5), .08, .45, .05); block(a, at(0, 1.08, 0), Vector3(1.75, .24, 1.75), .06, .45, .04); n.add_child(show_mesh(finish([[a, wall_mat()]]))); var m := model("concrete_cat_statue", 0, 2.3, "y", {"moss": .55, "tint": Vector3(1.1, 1., .9)}); m.position.y = 1.2; n.add_child(m)
		"fire":
			var a := begin(); block(a, at(0, -.1, 0), Vector3(.9, 2.2, .9), .07, .5, .05); n.add_child(show_mesh(finish([[a, wall_mat()]]))); var m := model("stone_fire_pit", 0, 1.15, "x", {}); m.position.y = .98; n.add_child(m)
			for q in [[0, .95, 1.5], [.12, .6, 1.0]]: var f := flame(q[1], q[2]); f.position = Vector3(q[0], 1.05, 0); n.add_child(f)
		"arch": return arch(v)
	return n
