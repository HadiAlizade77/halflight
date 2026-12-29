class_name HollowEye extends Control
## The Hollow's eye: it opens as the danger grows.
var open := 0.0
func _draw() -> void:
	var w := size.x; var h := size.y; var o := maxf(open, .03); var top := PackedVector2Array(); var bot := PackedVector2Array()
	for i in 25: var f := i / 24.0; var c := sin(f * PI) * h * .5 * o; top.append(Vector2(f * w, h / 2 - c)); bot.append(Vector2(f * w, h / 2 + c * .8))
	var all := top.duplicate(); for i in range(23, 0, -1): all.append(bot[i])
	if o > .05: draw_colored_polygon(all, Color(.03, .02, .02, .85))
	var r := h * .5 * o * .82
	if r > 2:
		for i in 6: draw_circle(Vector2(w / 2, h / 2), r * (1 - i * .13), Color(1, .28 + i * .09, .05 + i * .04).lerp(Color(1, .8, .4), i / 9.0))
		var p := PackedVector2Array(); for i in 16: var a := TAU * i / 16; p.append(Vector2(w / 2 + cos(a) * r * .20, h / 2 + sin(a) * r * .92))
		draw_colored_polygon(p, Color(.02, .01, .01))
	draw_polyline(top, Color(1, .93, .82, .95), 2.5, true); draw_polyline(bot, Color(1, .93, .82, .95), 2.5, true)
