class_name Rules extends RefCounted
## The whole game without any graphics: movement, obstacles, crossing, the Hollow, scoring.
## The view reads this state every frame and empties `events`.

const LW := 2.25   # lane width
const TL := 6.0    # length of one piece of bridge
const AHEAD := 165.0
const HINT_LANE := "Swipe left or right to change lanes"

class Cell:
	var t: String; var w: int; var hit := false   # t: block, bar, beam. w: world it is solid in, or -1 for both
	func _init(kind: String, world := -1) -> void: t = kind; w = world
class Row:
	var s: float; var cells: Array = [null, null, null]; var gate := -1; var gap := -1; var length := 0.0; var hint := ""; var hit := false; var view: Array = []
class Glint:
	var s: float; var x: float; var y: float; var w: int; var got := false
class Orb:
	var s: float; var x: float; var key: String; var got := false; var view: Node3D

var rng := RandomNumberGenerator.new()
var events: Array = []
var rows: Array[Row] = []; var glints: Array[Glint] = []; var orbs: Array[Orb] = []; var gaps := {}
var mode := "menu"; var veteran := false
var next := 0.0; var want := 0; var last := ""; var stage := 0; var orb_at := 0.0; var lay_lane := 1

var D := 0.0; var t := 0.0; var speed := 0.0; var lane := 1; var x := 0.0; var y := 0.0; var vx := 0.0; var vy := 0.0
var air := false; var slide := 0.0; var queued := ""; var queue_t := 0.0; var world := 0; var since := 9.0; var p := 0.05
var mult := 1; var score := 0.0; var got := 0; var inv := 0.0; var half := 0.0; var pull := 0.0; var fall := 0.0; var dead := 0.0; var why := ""
var trip := 0.0; var streak := 0; var streak_t := 0.0; var perfect := 0; var hits := 0; var crosses := 0; var over := false

func reset(m: String, sd := -1) -> void:
	if sd >= 0: rng.seed = sd
	else: rng.randomize()
	for r in rows: events.append(["drop_row", r])
	for o in orbs: events.append(["drop_orb", o])
	rows = []; glints = []; orbs = []; gaps = {}; mode = m; next = 48.0 if m == "run" else 40.0; want = 0; last = ""; stage = 0; orb_at = 260.0; lay_lane = 1
	D = 0; t = 0; speed = 0; lane = 1; x = 0; y = 0; vx = 0; vy = 0; air = false; slide = 0; queued = ""; world = 0; since = 9; p = .05
	mult = 1; score = 0; got = 0; inv = 0; half = 0; pull = 0; fall = 0; dead = 0; why = ""; trip = 0; streak = 0; streak_t = 0; perfect = 0; hits = 0; crosses = 0; over = false

func diff() -> float: return 1.0 - exp(-t / 80.0)
func gap_at(s: float) -> int: return gaps.get(floori(s / TL), -1)
func jump_time() -> float: return lerpf(.64, .54, diff())
func emit(n: String, a = null, b = null) -> void: events.append([n, a, b])

# ---------- laying the bridge ----------
func _row(s: float, cells: Array, gate := -1, gap := -1, length := 0.0, hint := "") -> void:
	var r := Row.new(); r.s = s; r.cells = cells; r.gate = gate; r.gap = gap; r.length = length; r.hint = hint
	if gap >= 0: for i in int(length / TL): gaps[floori(s / TL + .01) + i] = gap
	rows.append(r)
func _line(s: float, l: int, w: int, n: int, arc := false) -> void:
	for i in n:
		var g := Glint.new(); g.s = s + i * 1.7; g.x = (l - 1) * LW; g.y = .85 + (sin(float(i) / (n - 1) * PI) * 1.75 if arc else 0.0); g.w = w; glints.append(g)
func _shuffle(a: Array) -> Array:
	for i in range(a.size() - 1, 0, -1): var j := rng.randi_range(0, i); var q = a[i]; a[i] = a[j]; a[j] = q
	return a
func _find(c: Array, f: Callable) -> int:
	for i in c.size(): if f.call(c[i]): return i
	return 0
func _lay() -> void:
	var s := next; var d := diff(); var space := maxf(speed, 13.0) * (1.28 - d * .42) + 2.0
	if mode == "learn":
		match stage:
			0: _row(s, [null, Cell.new("block"), Cell.new("block")], -1, -1, 0, HINT_LANE)
			1: _row(s, [Cell.new("block"), Cell.new("block"), null], -1, -1, 0, HINT_LANE)
			2: _row(s, [Cell.new("bar"), Cell.new("bar"), Cell.new("bar")], -1, -1, 0, "Swipe up to jump")
			3: _row(s, [Cell.new("beam"), Cell.new("beam"), Cell.new("beam")], -1, -1, 0, "Swipe down to slide")
			4: _row(s, [null, null, null], 0, -1, 0, "These doors are only shut by day. Tap to cross into night")
			5: _row(s, [null, null, null], 1, -1, 0, "Thorns grow here at night. Tap to cross back")
			6: _row(ceilf(s / TL) * TL, [null, null, null], -1, 0, 18, "By day this bridge is gone. Tap before the edge")
		stage += 1; next += 58.0 if stage == 7 else 34.0
		if stage == 7: want = 1; mode = "run"
		return
	var kinds := {"block": 3.0, "two": 2.4, "bar": 1.6, "beam": 1.6, "mix": 1 + d * 3, "gate": 3.0, "gap": 1.8 + d, "split": 1.6 + d * 2 if d > .12 else 0.0, "flip": 1.2 + d * 2 if d > .3 else 0.0}
	if kinds.has(last): kinds[last] *= .35
	var total := 0.0; for v in kinds.values(): total += v
	var pick := rng.randf() * total; var k := "block"
	for q in kinds: pick -= kinds[q]; if pick < 0: k = q; break
	last = k; var length := 0.0; var other := rng.randi_range(0, 1); var cl := lay_lane; var free := clampi(cl + [-1, 1, 1, -1, 0][rng.randi_range(0, 4)], 0, 2)
	match k:
		"block": var c := [null, null, null]; c[cl] = Cell.new("block"); _row(s, c); var f: int = [[1, 2], [0, 2], [0, 1]][cl][rng.randi_range(0, 1)]; _line(s - 5, f, other, 6); lay_lane = f
		"two": var c := [Cell.new("block"), Cell.new("block"), Cell.new("block")]; c[free] = null; _row(s, c); _line(s - 5, free, other, 7); lay_lane = free
		"bar", "beam":
			var c := [Cell.new(k), Cell.new(k), Cell.new(k)]
			if d < .4 and rng.randf() < .5: c[rng.randi_range(0, 2)] = null
			_row(s, c); _line(s - 4.3, cl, other if k == "bar" else -1, 6, k == "bar")
		"mix": var c := _shuffle([Cell.new("block"), Cell.new("bar"), Cell.new("beam")]); _row(s, c); lay_lane = _find(c, func(q): return q.t != "block")
		"split":
			var c := _shuffle([Cell.new("block"), Cell.new("block", 0), Cell.new("block", 1)]); _row(s, c)
			var f := _find(c, func(q): return q.w == 0); _line(s - 5, f, 1, 7); _line(s - 5, _find(c, func(q): return q.w == 1), 0, 7); lay_lane = f
		"gate": var w := want if rng.randf() < .78 else 1 - want; _row(s, [null, null, null], w); want = 1 - w; _line(s + 3, cl, 1 - w, 7)
		"flip": var w := want; _row(s, [null, null, null], w); length = maxf(speed, 13) * .95; _row(s + length, [null, null, null], 1 - w); want = w; last = "gate"
		"gap":
			var w := want if rng.randf() < .8 else 1 - want; var a := ceilf(s / TL) * TL; length = TL * ((3 if rng.randf() < .5 else 4) + (1 if d > .5 else 0))
			_row(a, [null, null, null], -1, w, length); _line(a + 1, cl, 1 - w, int(length / 1.7)); want = 1 - w; length += a - s
	next = s + length + space
	if s > orb_at:
		orb_at = s + rng.randf_range(330, 520); var o := Orb.new(); o.s = next - space * .5; o.x = (rng.randi_range(0, 2) - 1) * LW; o.key = ["half", "pull", "hush"][rng.randi_range(0, 2)]; orbs.append(o)
func stream() -> void:
	if mode != "menu": while next < D + AHEAD: _lay()
	while rows.size() and rows[0].s + rows[0].length < D - 8: emit("drop_row", rows.pop_front())
	while orbs.size() and (orbs[0].got or orbs[0].s < D - 8): emit("drop_orb", orbs.pop_front())
	glints = glints.filter(func(g): return not g.got and g.s > D - 8)
	for k in gaps.keys(): if k < floori((D - 20) / TL): gaps.erase(k)

# ---------- what the player does ----------
func _solid_in(r: Row, w: int) -> bool: return r.gate == w or r.gap == w or (r.cells[lane] != null and r.cells[lane].w == w)
func cross() -> void:
	if dead > 0 or since < .16: return
	var old := world; world = 1 - old; var rested := minf(1, since / 3); since = 0; crosses += 1; p = maxf(0, p - .42 * rested); emit("cross")
	var near := false
	for r in rows: if _solid_in(r, old) and r.s > D and (r.s - D) / maxf(speed, 1) < .42: near = true
	var saved := fall > 0
	if saved: fall = 0; y = 0; vy = 0
	if (near or saved) and half <= 0: perfect += 1; p = maxf(0, p - .14); mult = mini(8, mult + 1); emit("perfect", saved)
func act(a: String) -> void:
	if dead > 0 or over: return
	match a:
		"cross": cross()
		"left": if lane > 0: lane -= 1; emit("lane")
		"right": if lane < 2: lane += 1; emit("lane")
		"up":
			if not air and fall <= 0: air = true; slide = 0; vy = 4 * 1.95 / jump_time(); emit("jump")
			else: queued = a; queue_t = .16
		"down":
			if air: vy = -19; queued = a; queue_t = .4
			elif fall <= 0: slide = .62; emit("slide")
func _hit(r: Row, i: int) -> void:
	if inv > 0: return
	hits += 1; p = p + .46 if veteran or r.s > 300 else minf(.6, p + .1); inv = 1.15; trip = .5; mult = 1; emit("hit", r, i)
func _die(reason: String) -> void:
	if dead > 0: return
	dead = .001; why = reason; emit("die")

func step(dt: float) -> void:
	var d := diff(); var prev := D; since += dt
	if mode != "learn": t += dt
	var top := 13.5 + 15.5 * (1 - exp(-t / 95)); var goal := 0.0 if dead > 0 else top * (.55 if trip > 0 else 1.0)
	speed += (goal - speed) * (1 - exp(-dt * (2.2 if dead > 0 else 3.2))); D += speed * dt
	inv = maxf(0, inv - dt); half = maxf(0, half - dt); pull = maxf(0, pull - dt); trip = maxf(0, trip - dt); slide = maxf(0, slide - dt); streak_t = maxf(0, streak_t - dt); queue_t -= dt
	if streak_t <= 0: streak = 0
	if queue_t <= 0: queued = ""
	var ox := x; x += ((lane - 1) * LW - x) * (1 - exp(-dt * 15)); vx = (x - ox) / maxf(dt, .001)
	if air:
		vy -= 8 * 1.95 / pow(jump_time(), 2) * dt; y += vy * dt
		if y <= 0:
			y = 0; vy = 0; air = false; emit("land")
			if queued != "": var a := queued; queued = ""; act(a)
	if not air and dead <= 0 and half <= 0:
		if gap_at(D - .35) == world and gap_at(D + .35) == world:
			if fall <= 0: vy = 0
			fall += dt; vy -= 30 * dt; y += vy * dt
			if mode == "learn" and y < -.5: cross()
			elif y < -1.4: _die("You fell between worlds")
		elif fall > 0:
			if y < -.6: _die("You fell between worlds")
			else: fall = 0; y = 0; vy = 0
	if dead > 0:
		dead += dt
		if fall > 0: vy -= 30 * dt; y += vy * dt
		if dead > 1.6: over = true
		return
	if mode != "learn" and half <= 0: p += dt * (.066 + d * .038)
	p = clampf(p, 0, 1.2)
	if p >= 1: _die("The Hollow caught you")
	score += (D - prev) * mult
	for r in rows:
		if r.s > D + 1: break
		if prev > r.s + .7: continue
		if r.gate == world and half <= 0 and not r.hit and D > r.s - .75: r.hit = true; _hit(r, -1)
		for i in 3:
			var c: Cell = r.cells[i]
			if c == null or c.hit or (c.w >= 0 and (c.w != world or half > 0)) or absf(x - (i - 1) * LW) > .92: continue
			if absf(D - r.s) > (.7 if c.t == "block" else .4) + speed * dt: continue
			if (y < .72 if c.t == "bar" else slide <= 0 if c.t == "beam" else y < 2.6): c.hit = true; _hit(r, i)
	for o in orbs:
		if not o.got and absf(o.s - D) < 1 and absf(o.x - x) < 1.3 and y < 2:
			o.got = true; emit("orb", o.key)
			match o.key:
				"half": half = 7
				"pull": pull = 9
				"hush": p = 0
	for g in glints:
		if g.w >= 0 and g.w != world and half <= 0: continue
		var dz := g.s - D
		if dz > 14: break
		if pull > 0 and dz > -3: var e := 1 - exp(-dt * 9); g.x += (x - g.x) * e; g.y += (y + .9 - g.y) * e; g.s -= maxf(0, dz) * e * .5
		if not g.got and absf(dz) < .8 and absf(g.x - x) < .95 and absf(g.y - y - .85) < 1.05: g.got = true; got += 1; score += 5 * mult; emit("glint", g, streak); streak += 1; streak_t = .7

# ---------- plays by itself, to prove every stretch can be survived ----------
func autopilot() -> void:
	var r: Row = null
	for q in rows: if q.s + q.length > D - .4: r = q; break
	if r == null: return
	var tta := (r.s - D) / maxf(speed, 1); var bad := maxi(r.gate, r.gap)
	if half <= 0 and bad == world and tta < .34 and tta > -.1: return cross()
	if p > .5 and gap_at(D) < 0 and tta > .8 and since > 2.6: return cross()
	if tta > 1 or tta < -.05: return
	var best := lane; var low := 1e9
	for i in 3:
		var c: Cell = r.cells[i]; var hard: bool = c != null and (c.w < 0 or c.w == world); var cost := absf(i - lane) * .5 + (0.0 if not hard else 99.0 if c.t == "block" else 1.2)
		if cost < low: low = cost; best = i
	if best != lane: return act("left" if best < lane else "right")
	var c: Cell = r.cells[best]
	if c == null or (c.w >= 0 and c.w != world): return
	if c.t == "bar" and tta < .27 and not air: act("up")
	if c.t == "beam" and tta < .2 and slide <= 0 and not air: act("down")
