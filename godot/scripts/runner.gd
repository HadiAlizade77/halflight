class_name Runner extends Node3D
## The runner: recorded run and idle, with jump, slide and lean posed on top of the skeleton.
var sk: Skeleton3D; var ap: AnimationPlayer; var bones := {}; var body: Node3D; var lamp: OmniLight3D
var w_air := 0.0; var w_slide := 0.0; var lean := 0.0; var turn := 0.0; var mats: Array = []
var pts: Array[Vector3] = []; var cloth := ArrayMesh.new(); var scarf: MeshInstance3D; var clock := 0.0

func _ready() -> void:
	body = load("res://models/runner/runner.glb").instantiate(); add_child(body)
	sk = body.find_children("*", "Skeleton3D", true, false)[0]; ap = body.find_children("*", "AnimationPlayer", true, false)[0]; ap.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	for i in sk.get_bone_count(): bones[sk.get_bone_name(i).get_slice(":", 1).trim_prefix("mixamorig").trim_prefix("_")] = i
	for n in ["Run", "Idle"]: ap.get_animation(n).loop_mode = Animation.LOOP_LINEAR
	for m in body.find_children("*", "MeshInstance3D", true, false):
		m.extra_cull_margin = 20
		for s in m.mesh.get_surface_count(): var q: ShaderMaterial = Kit.skin("runner", m.mesh.surface_get_material(s), {"tint": Vector3(1.25, 1.12, 1.0), "rough": .8}, 0); m.set_surface_override_material(s, q); mats.append(q)
	lamp = OmniLight3D.new(); lamp.light_color = Color(1, .62, .30); lamp.omni_range = 8; lamp.light_energy = 1.1; lamp.omni_attenuation = 1.3; lamp.position = Vector3(.3, 1.5, .5); add_child(lamp)
	scarf = Kit.show_mesh(cloth); scarf.top_level = true; add_child(scarf); for i in 16: pts.append(Vector3(0, 1.5, i * .1)); ap.play("Idle")
func rot(b: String, axis: Vector3, deg: float, k: float) -> void:
	if k < .002 or not bones.has(b): return
	var i: int = bones[b]; sk.set_bone_pose_rotation(i, sk.get_bone_pose_rotation(i).slerp(sk.get_bone_rest(i).basis.get_rotation_quaternion() * Quaternion(axis, deg_to_rad(deg)), k))
func pose(dt: float, r: Rules, idle: bool) -> void:
	clock += dt; var X := Vector3.RIGHT; var Z := Vector3.BACK; var a := "Idle" if idle else "Run"
	if ap.current_animation != a: ap.play(a, .25)
	ap.advance(dt * (1.0 if idle else clampf(r.speed / 13.0, .4, 1.75))); var e := 1 - exp(-dt * 16)
	w_air += ((1.0 if r.air or r.fall > 0 else 0.0) - w_air) * e; w_slide += ((1.0 if r.slide > 0 and not r.air else 0.0) - w_slide) * e; lean += (-r.vx * .032 - lean) * e; turn = lerp_angle(turn, PI if idle else 0.0, 1 - exp(-dt * 9))
	var u := clampf(r.vy / 9, -1, 1)
	rot("LeftUpLeg", X, -78 - u * 14, w_air); rot("LeftLeg", X, 92 + u * 22, w_air); rot("RightUpLeg", X, 18 + u * 26, w_air); rot("RightLeg", X, 58, w_air); rot("Spine", X, 12 + u * 6, w_air)
	rot("LeftUpLeg", X, -98, w_slide); rot("LeftLeg", X, 14, w_slide); rot("RightUpLeg", X, -58, w_slide); rot("RightLeg", X, 108, w_slide); rot("Spine", X, 16, w_slide); rot("Spine1", X, 12, w_slide); rot("Neck", X, 18, w_slide)
	body.rotation = Vector3(-w_slide * .95, 0, 0); body.position = Vector3(0, w_slide * .02, w_slide * .0); rotation = Vector3(0, turn, 0); rotation.z = lean
	if sk.has_method("force_update_all_bone_transforms"): sk.force_update_all_bone_transforms()
	_cloth(dt, idle)
func _cloth(dt: float, idle: bool) -> void:
	var i: int = bones.get("Neck", 0); var root := sk.global_transform * sk.get_bone_global_pose(i).origin + Vector3(0, -.02, .10); pts[0] = root; var e := 1 - exp(-dt * 24)
	for k in range(1, 16):
		var q := pts[k - 1]; var to := q + (Vector3(.075, -.035 + sin(clock * 1.7 - k * .5) * .03, .035) if idle else Vector3(sin(clock * 7 - k * .55) * .022, .012 + sin(clock * 8.5 - k * .7) * .034, .105)); pts[k] = pts[k].lerp(to, e); var d := pts[k] - q
		if d.length() > .14: pts[k] = q + d.normalized() * .14
	var V := PackedVector3Array(); var N := PackedVector3Array(); var U := PackedVector2Array(); var T := PackedFloat32Array(); var C := PackedColorArray(); var I := PackedInt32Array()
	for k in 16:
		var w := .055 + .02 * sin(k * .4); var tw := sin(clock * 3 - k * .4) * .5 + .5; var sd := Vector3(cos(tw), sin(tw), 0) * w
		for s in [-1, 1]: V.append(pts[k] + sd * s); N.append(Vector3(-sin(tw), cos(tw), .3).normalized()); U.append(Vector2(s * .1, k * .12)); T.append_array([1, 0, 0, 1]); C.append(Color(.5, 1, 0))
		if k < 15: var b := k * 2; I.append_array([b, b + 1, b + 2, b + 1, b + 3, b + 2])
	var A := []; A.resize(Mesh.ARRAY_MAX); A[Mesh.ARRAY_VERTEX] = V; A[Mesh.ARRAY_NORMAL] = N; A[Mesh.ARRAY_TEX_UV] = U; A[Mesh.ARRAY_TANGENT] = T; A[Mesh.ARRAY_COLOR] = C; A[Mesh.ARRAY_INDEX] = I
	cloth.clear_surfaces(); cloth.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, A); cloth.surface_set_material(0, Kit.mat("scarf", "", {"tint": Vector3(.36, .030, .022), "metal": 0.0, "rough": .8, "cut": .01, "leaf": .5}))
