extends Node3D
## Draws the rules: world, camera, sound, screens and touch.
const SUN := Vector3(.2605, .3584, -.8965)
var R := Rules.new(); var state := "menu"; var runner: Runner; var cam: Camera3D; var env: Environment; var pools := {}
var tiles: Array = []; var piers: MultiMeshInstance3D; var coins: Array = []; var scn: Array = []; var scene_at := {}; var fx_pool: Array = []; var fx_i := 0
var ripple := 9.0; var origin := Vector3.ZERO; var hollow := 0.0; var shake := 0.0; var shift := 0.0; var slow := 1.0; var T := 0.0; var menu_t := 0.0; var run_t := 0.0; var first := true; var look := Vector3.ZERO; var stride := 0.0
var save := ConfigFile.new(); var best := 0; var bank := 0; var learned := false; var muted := false
var stems := {}; var sfx := {}; var voices: Array = []; var ui := {}; var ink: ShaderMaterial; var font: Font; var body_font: Font
var bot := false; var shots := ""; var shot_every := 2.0; var shot_n := 0; var shot_t := 0.0; var fps_t := 0.0; var fps_n := 0; var args := {}

func _ready() -> void:
	for a in OS.get_cmdline_user_args(): var q := a.trim_prefix("--").split("="); args[q[0]] = q[1] if q.size() > 1 else "1"
	randomize(); save.load("user://save.cfg"); best = save.get_value("s", "best", 0); bank = save.get_value("s", "bank", 0); learned = save.get_value("s", "learned", false); muted = save.get_value("s", "muted", false)
	_stage(); _audio(); _screens(); DisplayServer.screen_set_keep_on(true); Engine.max_fps = 0
	if OS.has_feature("mobile"): get_viewport().scaling_3d_scale = .72
	bot = args.has("bot"); shots = args.get("shots", ""); shot_every = float(args.get("every", "2"))
	if args.has("run"): learned = args["run"] != "learn"; begin(int(args.get("seed", "7")))
	else: menu()

func _stage() -> void:
	RenderingServer.global_shader_parameter_set("w_sun", SUN)
	env = Environment.new(); env.background_mode = Environment.BG_COLOR; env.background_color = Color(.02, .04, .06); env.ambient_light_source = Environment.AMBIENT_SOURCE_DISABLED; env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.fog_enabled = false; env.tonemap_mode = Environment.TONE_MAPPER_ACES; env.tonemap_exposure = 1.0; env.tonemap_white = 6.0; env.glow_enabled = true; env.glow_intensity = .55; env.glow_bloom = .04; env.glow_hdr_threshold = 1.05; env.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
	env.adjustment_enabled = true; env.adjustment_saturation = 1.06; env.adjustment_contrast = 1.03
	var we := WorldEnvironment.new(); we.environment = env; add_child(we)
	var sun := DirectionalLight3D.new(); add_child(sun); sun.look_at_from_position(SUN * 10, Vector3.ZERO); sun.shadow_enabled = true; sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL; sun.directional_shadow_max_distance = 48; sun.shadow_bias = .06; sun.shadow_normal_bias = 1.2; sun.directional_shadow_fade_start = .8
	cam = Camera3D.new(); cam.near = .15; cam.far = 460; add_child(cam); cam.make_current()
	var s := SphereMesh.new(); s.radius = 400; s.height = 800; s.radial_segments = 32; s.rings = 20; s.material = Kit.fx("sky", {"sky_day": load("res://sky/sky_day.png"), "sky_night": load("res://sky/sky_night.png")}); var sky := MeshInstance3D.new(); sky.mesh = s; sky.name = "Sky"; sky.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; cam.add_child(sky); sky.top_level = true; sky.extra_cull_margin = 9999
	for k in 3:
		var set_: Array = []
		for v in (3 if k == 0 else 1): set_.append(_multi(Kit.tile(k, v), 40))
		tiles.append(set_)
	piers = _multi(Kit.pier(), 10)
	var sm := CylinderMesh.new(); sm.top_radius = .25; sm.bottom_radius = .25; sm.height = .055; sm.radial_segments = 20; sm.rings = 1; sm.material = Kit.mat("coin", "", {"tint": Vector3(1., .66, .20), "rough": .28, "glow_day": Vector3(.42, .20, .02)}, 1); sm.material.set_shader_parameter("glow_tex", 1.0); coins.append(_multi(sm, 160))
	var mm := CylinderMesh.new(); mm.top_radius = .25; mm.bottom_radius = .25; mm.height = .055; mm.radial_segments = 20; mm.rings = 1; mm.material = Kit.mat("coin2", "", {"tint": Vector3(.72, .86, 1.), "tint_night": Vector3.ONE, "rough": .22, "glow_night": Vector3(.05, .26, .40)}, 2); mm.material.set_shader_parameter("glow_tex", 1.0); coins.append(_multi(mm, 160))
	var qm := QuadMesh.new(); qm.material = Kit.fx("motes"); for i in 70: var m := MeshInstance3D.new(); m.mesh = qm; m.position = Vector3(randf_range(-9, 9), randf_range(-.5, 6), randf_range(0, 50)); m.extra_cull_margin = 9999; m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; add_child(m)
	runner = Runner.new(); add_child(runner)
	for i in 6: var c := CPUParticles3D.new(); c.emitting = false; c.one_shot = true; c.explosiveness = .95; c.lifetime = .7; c.direction = Vector3.UP; c.spread = 75; c.gravity = Vector3(0, -8, 9); var q := QuadMesh.new(); q.size = Vector2(.09, .09); var sm3 := StandardMaterial3D.new(); sm3.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; sm3.albedo_texture = _dot(); sm3.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; sm3.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES; sm3.vertex_color_use_as_albedo = true; sm3.disable_fog = true; q.material = sm3; c.mesh = q; add_child(c); fx_pool.append(c)
func _multi(m: Mesh, n: int) -> MultiMeshInstance3D:
	var i := MultiMeshInstance3D.new(); var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = m; mm.instance_count = n; mm.visible_instance_count = 0; mm.custom_aabb = AABB(Vector3(-20, -40, -260), Vector3(40, 60, 300)); i.multimesh = mm; add_child(i); return i
func _dot() -> Texture2D: var g := GradientTexture2D.new(); g.width = 32; g.height = 32; g.fill = GradientTexture2D.FILL_RADIAL; g.fill_from = Vector2(.5, .5); g.fill_to = Vector2(1, .5); g.gradient = Gradient.new(); g.gradient.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, 0)]); return g
func burst(p: Vector3, n: int, col: Color, v := 4.0, sz := 1.0) -> void:
	var c: CPUParticles3D = fx_pool[fx_i % 6]; fx_i += 1; c.position = p; c.amount = n; c.color = col * 2.2; c.initial_velocity_min = v * .3; c.initial_velocity_max = v; c.scale_amount_min = .5 * sz; c.scale_amount_max = 1.5 * sz; c.restart()

# ---------- sound ----------
func _audio() -> void:
	for k in ["day", "night", "drum"]: var s: AudioStreamOggVorbis = load("res://audio/%s.ogg" % k); s.loop = true; var p := AudioStreamPlayer.new(); p.stream = s; p.volume_db = -60; add_child(p); stems[k] = p
	for k in ["lane", "jump", "slide", "land", "step", "to_night", "to_day", "glint", "perfect", "hit", "orb", "end", "ui"]: sfx[k] = load("res://audio/%s.wav" % k)
	for i in 12: var p := AudioStreamPlayer.new(); add_child(p); voices.append(p)
	for k in stems: stems[k].play()
	AudioServer.set_bus_mute(0, muted)
func play(k: String, pitch := 1.0, db := -4.0) -> void:
	for p in voices: if not p.playing: p.stream = sfx[k]; p.pitch_scale = pitch; p.volume_db = db; p.play(); return
func _mix(dt: float) -> void:
	var on := state != "over"; var e := 1 - exp(-dt * 7); var want := {"day": -5.0 if R.world == 0 and on else -34.0, "night": -4.0 if R.world == 1 and on else -36.0, "drum": -5.0 if state == "run" and on else -30.0}
	for k in stems: stems[k].volume_db += (want[k] - stems[k].volume_db) * e

# ---------- screens ----------
func _label(txt: String, sz: int, f: Font, par: Node, col := Color(1, .96, .89)) -> Label:
	var l := Label.new(); l.text = txt; l.add_theme_font_override("font", f); l.add_theme_font_size_override("font_size", sz); l.add_theme_color_override("font_color", col); l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, .55)); l.add_theme_constant_override("shadow_offset_y", 2); l.add_theme_constant_override("shadow_outline_size", 6); l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; l.mouse_filter = Control.MOUSE_FILTER_IGNORE; par.add_child(l); return l
func _button(txt: String, main: bool, par: Node, f: Callable) -> Button:
	var b := Button.new(); b.text = txt; b.focus_mode = Control.FOCUS_NONE; b.custom_minimum_size = Vector2(0, 78 if main else 56); b.add_theme_font_override("font", font if main else body_font); b.add_theme_font_size_override("font_size", 34 if main else 20)
	for st in ["normal", "hover", "pressed"]:
		var s := StyleBoxFlat.new(); s.set_corner_radius_all(10); s.bg_color = Color(.93, .72, .38) if main else Color(.03, .06, .08, .62)
		if st == "pressed": s.bg_color = s.bg_color.darkened(.2)
		if not main: s.set_border_width_all(1); s.border_color = Color(1, .93, .8, .35)
		b.add_theme_stylebox_override(st, s)
	for c in ["font_color", "font_hover_color", "font_pressed_color"]: b.add_theme_color_override(c, Color(.14, .07, .03) if main else Color(1, .96, .89))
	b.pressed.connect(func(): play("ui"); f.call()); par.add_child(b); return b
func _screens() -> void:
	font = load("res://fonts/marcellus.woff2"); var fv := FontVariation.new(); fv.base_font = load("res://fonts/figtree.woff2"); fv.variation_opentype = {"wght": 600}; body_font = fv
	var layer := CanvasLayer.new(); add_child(layer); var over := ColorRect.new(); ink = ShaderMaterial.new(); ink.shader = load("res://shaders/hollow.gdshader"); over.material = ink; over.set_anchors_preset(Control.PRESET_FULL_RECT); over.mouse_filter = Control.MOUSE_FILTER_IGNORE; layer.add_child(over)
	var safe := MarginContainer.new(); safe.set_anchors_preset(Control.PRESET_FULL_RECT); safe.mouse_filter = Control.MOUSE_FILTER_IGNORE; layer.add_child(safe); ui.safe = safe
	var hud := Control.new(); hud.mouse_filter = Control.MOUSE_FILTER_IGNORE; safe.add_child(hud); ui.hud = hud
	var p := _button("II", false, hud, pause); p.size = Vector2(56, 56); ui.pause = p
	var eye := HollowEye.new(); eye.custom_minimum_size = Vector2(130, 54); eye.size = Vector2(130, 54); eye.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP, Control.PRESET_MODE_KEEP_SIZE); eye.mouse_filter = Control.MOUSE_FILTER_IGNORE; hud.add_child(eye); ui.eye = eye
	var pts := VBoxContainer.new(); pts.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT); pts.grow_horizontal = Control.GROW_DIRECTION_BEGIN; pts.mouse_filter = Control.MOUSE_FILTER_IGNORE; pts.add_theme_constant_override("separation", -2); hud.add_child(pts)
	for q in [["score", 40, font], ["glints", 20, body_font], ["mult", 30, font]]: ui[q[0]] = _label("", q[1], q[2], pts, Color(1, .82, .45) if q[0] != "score" else Color(1, .96, .89)); ui[q[0]].horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	ui.buff = _label("", 20, body_font, hud); ui.buff.position = Vector2(0, 70)
	ui.toast = _label("", 50, font, hud); ui.toast.set_anchors_preset(Control.PRESET_TOP_WIDE); ui.toast.anchor_top = .24; ui.toast.anchor_bottom = .24; ui.toast.modulate.a = 0
	ui.hint = _label("", 25, body_font, hud); ui.hint.anchor_left = .04; ui.hint.anchor_right = .96; ui.hint.anchor_top = .80; ui.hint.anchor_bottom = .90; ui.hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; ui.hint.modulate.a = 0
	var m := VBoxContainer.new(); m.mouse_filter = Control.MOUSE_FILTER_IGNORE; safe.add_child(m); ui.menu = m; m.add_theme_constant_override("separation", 12)
	_label("Halflight", 92, font, m); ui.best = _label("", 21, body_font, m); var gap := Control.new(); gap.size_flags_vertical = Control.SIZE_EXPAND_FILL; gap.mouse_filter = Control.MOUSE_FILTER_IGNORE; m.add_child(gap)
	_button("Run", true, m, func(): begin()); var row := HBoxContainer.new(); row.add_theme_constant_override("separation", 12); m.add_child(row)
	var h := _button("How to play", false, row, func(): learned = false; begin()); h.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ui.mute = _button("", false, row, func(): muted = not muted; AudioServer.set_bus_mute(0, muted); ui.mute.text = "Sound off" if muted else "Sound on"; _store()); ui.mute.text = "Sound off" if muted else "Sound on"; ui.mute.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for k in ["over", "paused"]:
		var c := VBoxContainer.new(); c.alignment = BoxContainer.ALIGNMENT_CENTER; c.add_theme_constant_override("separation", 14); c.mouse_filter = Control.MOUSE_FILTER_IGNORE; safe.add_child(c); ui[k] = c; c.hide()
	ui.why = _label("", 34, font, ui.over); ui.final = _label("", 96, font, ui.over, Color(1, .82, .45)); ui.line = _label("", 20, body_font, ui.over); _button("Run again", true, ui.over, func(): begin()); _button("Back", false, ui.over, menu)
	_label("Paused", 60, font, ui.paused); _button("Keep running", true, ui.paused, resume); _button("End this run", false, ui.paused, func(): resume(); menu())
	_fit(); get_viewport().size_changed.connect(_fit)
func _fit() -> void:
	var v := get_viewport().get_visible_rect().size; var win := Vector2(DisplayServer.window_get_size()); var sa := DisplayServer.get_display_safe_area(); var top := sa.position.y * v.y / maxf(win.y, 1) if OS.has_feature("mobile") else 0.0
	for q in [["left", 22], ["right", 22], ["top", 18 + int(top)], ["bottom", 34]]: ui.safe.add_theme_constant_override("margin_" + q[0], q[1])
	ink.set_shader_parameter("asp", v.x / v.y)
func toast(s: String) -> void:
	var l: Label = ui.toast; l.text = s; l.modulate.a = 1; l.pivot_offset = l.size / 2; l.scale = Vector2.ONE * .7; var w := create_tween(); w.tween_property(l, "scale", Vector2.ONE, .16).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT); w.tween_interval(.45); w.tween_property(l, "modulate:a", 0.0, .25)
func _store() -> void: for q in [["best", best], ["bank", bank], ["learned", learned], ["muted", muted]]: save.set_value("s", q[0], q[1])
func _write() -> void: _store(); save.save("user://save.cfg")

func menu() -> void:
	state = "menu"; _clear(); R.reset("menu"); hollow = 0; ripple = 9; ui.menu.show(); ui.hud.hide(); ui.over.hide(); ui.paused.hide(); ui.best.text = "Best run %d" % best if best else "Swipe to run. Tap to cross between worlds"; RenderingServer.global_shader_parameter_set("w_old", 0.0); RenderingServer.global_shader_parameter_set("w_new", 0.0)
func begin(sd := -1) -> void:
	_clear(); R.veteran = learned; R.reset("run" if learned else "learn", sd); state = "run"; hollow = 0; ripple = 9; run_t = 0; slow = 1; ui.menu.hide(); ui.over.hide(); ui.paused.hide(); ui.hud.show(); RenderingServer.global_shader_parameter_set("w_old", 0.0); RenderingServer.global_shader_parameter_set("w_new", 0.0)
func pause() -> void: if state == "run" and R.dead <= 0: state = "paused"; ui.paused.show()
func resume() -> void: state = "run"; ui.paused.hide()
func finish() -> void:
	state = "over"; var sc := int(R.score); var rec := sc > best and best > 0; best = maxi(best, sc); bank += R.got; learned = learned or R.D > 270; _write()
	ui.why.text = "Your best run" if rec else R.why; ui.final.text = str(sc); ui.line.text = "%d m, %d glints, %d perfect crossings" % [R.D, R.got, R.perfect]; ui.over.show(); ui.hud.hide()
func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_APPLICATION_FOCUS_OUT: if not args.has("bot") and state == "run": pause()
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		if state == "run": pause()
		elif state == "menu": get_tree().quit()
		else: menu()

# ---------- pools ----------
func take(key: String, v: int, make: Callable) -> Node3D:
	var id := "%s:%d" % [key, v]; var a: Array = pools.get_or_add(id, []); var n: Node3D = a.pop_back() if a.size() else null
	if n == null: n = make.call(key, v); n.set_meta("id", id); add_child(n)
	n.show(); return n
func give(n: Node3D) -> void: n.hide(); pools[n.get_meta("id")].append(n)
func _clear() -> void:
	for q in scn: give(q.n)
	scn = []; scene_at = {"cliff-1": -40.0, "cliff1": -30.0, "isle-1": -10.0, "isle1": 8.0, "plant-1": -8.0, "plant1": -5.0, "post": 14.0, "arch": 66.0}
func _scenery() -> void:
	for k in scene_at:
		while scene_at[k] < R.D + (185 if k.begins_with("cliff") else 130):
			var s: float = scene_at[k]; var side := -1 if k.ends_with("-1") else 1
			if k.begins_with("cliff"): _put(s, "cliff", randi() % 4, Vector3(side * randf_range(27, 40), randf_range(-27, -17), 0), randf() * TAU); scene_at[k] += randf_range(20, 30)
			elif k.begins_with("isle"): _put(s, "isle", randi() % 3, Vector3(side * randf_range(10.5, 17), randf_range(-3.5, .5), 0), randf() * TAU); scene_at[k] += randf_range(22, 44)
			elif k.begins_with("plant"):
				if R.gap_at(s) < 0: _put(s, "plant", randi() % 8, Vector3(side * 3.5, .1, 0), 0.0 if side > 0 else PI)
				scene_at[k] += randf_range(3.5, 11)
			elif k == "post":
				for sd in [-1, 1]: if R.gap_at(s) < 0: _put(s, "cat" if int(s / 26) % 2 else "fire", 0, Vector3(sd * 4.75, 0, 0), -sd * .5)
				scene_at[k] += 26
			else:
				if R.gap_at(s) < 0: _put(s, "arch", randi() % 3, Vector3.ZERO, 0)
				scene_at[k] += randf_range(58, 100)
func _put(s: float, k: String, v: int, p: Vector3, ry: float) -> void: var n := take(k, v, Kit.scene); n.position = p; n.rotation.y = ry; scn.append({"s": s, "n": n, "back": 30.0 if k == "cliff" else 12.0})

# ---------- each frame ----------
func _events() -> void:
	for e in R.events:
		match e[0]:
			"drop_row": for n in e[1].view: give(n)
			"drop_orb": if e[1].view: give(e[1].view)
			"cross": _ripple(); play("to_night" if R.world else "to_day"); Input.vibrate_handheld(18); burst(runner.position + Vector3.UP, 22, Color(.3, 1, .8) if R.world else Color(1, .65, .25), 6)
			"perfect": slow = .32; toast("Caught it" if e[1] else ["Perfect", "Threaded", "So close"][R.perfect % 3]); play("perfect", 1.0 + R.mult * .03); Input.vibrate_handheld(35); burst(runner.position + Vector3.UP, 30, Color(1, .9, .7), 8)
			"hit": shake = 1; play("hit", randf_range(.9, 1.05), 0); Input.vibrate_handheld(90); burst(Vector3(R.x, 1.2, -.6), 40, Color(.35, .28, .22), 8, 2.2); toast("Ouch")
			"glint": play("glint", 1.0 + minf(e[2], 12) * .05, -11); burst(Vector3(e[1].x, e[1].y, -(e[1].s - R.D)), 5, Color(.4, .8, 1) if R.world else Color(1, .7, .25), 2.5)
			"orb": play("orb"); toast({"half": "Both worlds", "pull": "Lodestone", "hush": "The Hollow sleeps"}[e[1]]); Input.vibrate_handheld(30)
			"die": play("end", 1, 0); Input.vibrate_handheld(250)
			"jump": play("jump")
			"land": play("land", 1, -8); burst(Vector3(R.x, .05, .1), 8, Color(.4, .34, .27), 2, 1.2)
			"slide": play("slide", 1, -6); burst(Vector3(R.x, .08, .2), 16, Color(.4, .34, .27), 3, 1.2)
			"lane": play("lane", randf_range(.92, 1.1), -10)
	R.events.clear()
func _ripple() -> void: RenderingServer.global_shader_parameter_set("w_old", 1.0 - R.world); RenderingServer.global_shader_parameter_set("w_new", float(R.world)); ripple = 0; origin = Vector3(R.x, R.y + .9, 0); shift = 1; ink.set_shader_parameter("shift_col", Vector3(.35, .9, .8) if R.world else Vector3(1., .75, .4))
func _process(raw: float) -> void:
	var dt := minf(raw, .05); T += dt; slow += (1 - slow) * (1 - exp(-dt * 5)); var idle := state == "menu"
	if state == "paused": _mix(dt); return
	if state == "run":
		var sd := dt * slow; run_t += dt
		if bot: R.autopilot()
		var n := ceili(sd / .017); for i in n: R.step(sd / n)
		R.stream(); _events()
		if R.over: finish()
	elif idle:
		menu_t += dt; if menu_t > 6: menu_t = 0; R.world = 1 - R.world; _ripple()
		R.events.clear()
	_scenery(); _place(dt * slow); _camera(dt); _hud(dt); _mix(dt); _measure(raw)
	if shots != "": shot_t += dt; if shot_t > shot_every: shot_t = 0; shot_n += 1; get_viewport().get_texture().get_image().save_png("%s/g%d.png" % [shots, shot_n]); if shot_n >= int(args.get("count", "8")): get_tree().quit()
func _place(dt: float) -> void:
	ripple += dt; origin.z += R.speed * dt if state == "run" else 0.0; var G := RenderingServer
	G.global_shader_parameter_set("w_r", 1e4 if ripple > .95 else .8 + ripple * 55 + ripple * ripple * 230); if ripple > .95: G.global_shader_parameter_set("w_old", float(R.world))
	G.global_shader_parameter_set("w_o", origin); G.global_shader_parameter_set("w_scroll", R.D); G.global_shader_parameter_set("w_half", 1.0 if R.half > 0 and (R.half > 1.2 or sin(R.half * 24) > -.3) else 0.0); G.global_shader_parameter_set("w_bend", Vector2(0.0 if state == "menu" else sin(R.D * .0042) * .0006, .00035))
	var i0 := floori((R.D - 12) / 6); var n := [[0, 0, 0], [0], [0]]; var pn := 0
	for i in range(i0, i0 + 30):
		var g: int = R.gaps.get(i, -1); var k := 0 if g < 0 else 2 if g == 0 else 1; var v := posmod(i * 7 + i / 3, 3) if k == 0 else 0; var z := -(i * 6 + 3 - R.D)
		tiles[k][v].multimesh.set_instance_transform(n[k][v], Transform3D(Basis(Vector3.UP, PI if i % 2 else 0.0), Vector3(0, 0, z))); n[k][v] += 1
		if posmod(i, 5) == 0 and g < 0 and pn < 10: piers.multimesh.set_instance_transform(pn, Transform3D(Basis(), Vector3(0, 0, z))); pn += 1
	for k in 3: for v in n[k].size(): tiles[k][v].multimesh.visible_instance_count = n[k][v]
	piers.multimesh.visible_instance_count = pn
	for r in R.rows:
		if r.s > R.D + 135: break
		if r.view.is_empty() and not r.has_meta("made"):
			r.set_meta("made", true)
			for c in 3: if r.cells[c]: var q = r.cells[c]; var o := take(q.t + ("" if q.w < 0 else str(q.w)), randi() % 3 if q.w < 0 else 0, Kit.thing); o.position = Vector3((c - 1) * Rules.LW, 0, 0); r.view.append(o); q.set_meta("n", o)
			if r.gate >= 0: var o := take("gate%d" % r.gate, 0, Kit.thing); o.position = Vector3.ZERO; r.view.append(o)
		for o in r.view: o.position.z = -(r.s - R.D)
	for o in R.orbs: if o.s < R.D + 110:
		if o.view == null: o.view = take("orb_" + o.key, 0, _orb)
		o.view.visible = not o.got; o.view.position = Vector3(o.x, 1.25 + sin(T * 3) * .1, -(o.s - R.D)); o.view.rotation.y = T * 1.7
	var keep: Array = []
	for q in scn:
		if q.s < R.D - q.back: give(q.n)
		else: q.n.position.z = -(q.s - R.D); keep.append(q)
	scn = keep
	var c := [0, 0]
	for g in R.glints: if g.s < R.D + 90 and not g.got:
		var b := Basis(Vector3.UP, T * 2.4 + g.s * .25) * Basis(Vector3.RIGHT, PI / 2)
		for w in 2: if g.w != 1 - w and c[w] < 160: coins[w].multimesh.set_instance_transform(c[w], Transform3D(b, Vector3(g.x, g.y, -(g.s - R.D)))); c[w] += 1
	for w in 2: coins[w].multimesh.visible_instance_count = c[w]
	runner.position = Vector3(R.x, maxf(R.y, -30), 0); runner.visible = not (R.inv > 0 and R.dead <= 0 and sin(T * 46) > .4); runner.pose(dt, R, state == "menu")
	if state == "run" and not R.air and R.slide <= 0 and R.dead <= 0: stride += R.speed * dt; if stride > 2.3: stride = 0; play("step", randf_range(.85, 1.15), -15)
func _orb(k: String, _v: int) -> Node3D:
	var n := Node3D.new(); var col: Vector3 = {"orb_half": Vector3(1., .95, .8), "orb_pull": Vector3(1., .22, .12), "orb_hush": Vector3(.35, .55, 1.)}[k]; var s := SphereMesh.new(); s.radius = .3; s.height = .6; s.material = Kit.mat(k, "", {"tint": col, "tint_night": Vector3.ONE, "metal": 0., "rough": .25, "glow_day": col * 1.6, "glow_night": col * 1.6, "glow_tex": 1.0}); n.add_child(Kit.show_mesh(s))
	for i in 2: var t := TorusMesh.new(); t.inner_radius = .46; t.outer_radius = .52; t.material = Kit.bronze_mat(); var m := Kit.show_mesh(t); m.rotation = Vector3(PI / 2 * i, 0, .4); n.add_child(m)
	return n
func _camera(dt: float) -> void:
	var v := get_viewport().get_visible_rect().size; var wide := v.x > v.y; var idle := state == "menu"; var f := clampf((R.speed - 13) / 16, 0, 1)
	var cp := Vector3(.35, 1.15, 3.9) if idle else Vector3(R.x * .70, (2.9 if wide else 3.35) + R.y * .3, 5.2 if wide else 5.9); var cl := Vector3(0, 1.02, 0) if idle else Vector3(R.x * .8, 1.15 + R.y * .35, -7)
	var e := 1.0 if first else 1 - exp(-dt * (4.0 if idle or run_t < 1.2 else 11.0)); cam.position = cam.position.lerp(cp, e); look = look.lerp(cl, e); first = false
	shake = maxf(0, shake - dt * 2.6); shift = maxf(0, shift - dt * 2.4); var s := shake * shake * .22; var bob := 0.0 if idle or R.air else sin(T * 14) * .012
	cam.look_at_from_position(cam.position + Vector3(sin(T * 61) * s, cos(T * 53) * s + bob, 0), look + Vector3(0, bob, 0)); cam.rotate_object_local(Vector3.BACK, -R.vx * .0018)
	cam.fov += ((46.0 if idle else (52.0 if wide else 62.0) + f * 9 - shift * 5) - cam.fov) * e; cam.get_node("Sky").global_position = cam.global_position
	var goal := (.9 if R.fall > 0 else 1.05) + R.dead * .75 if R.dead > 0 else R.p; hollow += ((0.0 if idle else goal) - hollow) * (1 - exp(-dt * 5)); ink.set_shader_parameter("hollow", hollow); ink.set_shader_parameter("shift", maxf(0, shift - .55) * .9)
func _hud(dt: float) -> void:
	if state != "run": return
	ui.score.text = str(int(R.score)); ui.glints.text = "%d glints" % R.got; ui.mult.text = "x%d" % R.mult if R.mult > 1 else ""; ui.eye.open = clampf(R.p, 0, 1); ui.eye.queue_redraw(); ui.eye.scale = Vector2.ONE * (1.0 + (sin(T * 18) * .06 if R.p > .7 else 0.0)); ui.eye.pivot_offset = ui.eye.size / 2
	ui.buff.text = ("Both worlds %d" % ceili(R.half) if R.half > 0 else "") + ("\nLodestone %d" % ceili(R.pull) if R.pull > 0 else "")
	var h := ""; for r in R.rows: if r.s + r.length > R.D: h = r.hint if r.s - R.D < 32 else ""; break
	if R.stage > 6 and R.D > 262 and R.D < 330: h = "Stay in one world too long and the Hollow wakes. Cross to calm it"
	if h != "": ui.hint.text = h
	ui.hint.modulate.a = move_toward(ui.hint.modulate.a, 1.0 if h != "" else 0.0, dt * 5)
func _measure(raw: float) -> void: # keep it smooth: lower the 3D resolution if the phone falls behind
	fps_t += raw; fps_n += 1
	if fps_t < 1.5: return
	var fps := fps_n / fps_t; fps_t = 0; fps_n = 0; var v := get_viewport()
	if args.has("bot") or OS.has_feature("mobile"): print("fps %.0f scale %.2f state %s D %d draws %d tris %d" % [fps, v.scaling_3d_scale, state, R.D, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)])
	if OS.has_feature("mobile") and fps < 52 and v.scaling_3d_scale > .45 and T > 4: v.scaling_3d_scale -= .06

# ---------- touch ----------
var from := {}
func _unhandled_input(e: InputEvent) -> void:
	if state != "run": return
	if e is InputEventScreenTouch:
		if e.pressed: from[e.index] = {"p": e.position, "t": Time.get_ticks_msec(), "d": ""}
		elif from.has(e.index):
			if from[e.index].d == "" and Time.get_ticks_msec() - from[e.index].t < 400: R.act("cross")
			from.erase(e.index)
	elif e is InputEventScreenDrag and from.has(e.index):
		var q: Dictionary = from[e.index]; var v: Vector2 = e.position - q.p
		if maxf(absf(v.x), absf(v.y)) < 32: return
		var d := ("right" if v.x > 0 else "left") if absf(v.x) > absf(v.y) else ("down" if v.y > 0 else "up"); if d != q.d: R.act(d)
		q.d = d; q.p = e.position
	elif e is InputEventKey and e.pressed and not e.echo:
		var a: String = {KEY_LEFT: "left", KEY_A: "left", KEY_RIGHT: "right", KEY_D: "right", KEY_UP: "up", KEY_W: "up", KEY_DOWN: "down", KEY_S: "down", KEY_SPACE: "cross"}.get(e.keycode, "")
		if a: R.act(a)
		if e.keycode == KEY_ESCAPE: pause()
