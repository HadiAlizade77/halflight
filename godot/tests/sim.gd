extends SceneTree
## godot --headless --path godot --script tests/sim.gd -- <shard> <shards>
func _init() -> void:
	var a := OS.get_cmdline_user_args(); var shard := int(a[0]); var n := int(a[1])
	for sd in range(1, 25):
		if sd % n != shard: continue
		var r := Rules.new(); r.veteran = true; r.reset("run", sd * 101); var t := 0.0
		while t < 180 and not r.over: r.autopilot(); r.step(1 / 60.0); r.stream(); r.events.clear(); t += 1 / 60.0
		print("seed %d t %.0f m %d hits %d perfect %d crosses %d glints %d score %d %s" % [sd, t, r.D, r.hits, r.perfect, r.crosses, r.got, r.score, r.why if r.over else "alive"])
	if shard == 0:
		var r := Rules.new(); r.reset("learn", 5); var t := 0.0
		while t < 60 and not r.over: r.autopilot(); r.step(1 / 60.0); r.stream(); r.events.clear(); t += 1 / 60.0
		print("lesson: m %d hits %d %s" % [r.D, r.hits, r.why if r.over else "alive"])
	quit()
