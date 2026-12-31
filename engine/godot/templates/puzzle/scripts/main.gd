extends Node3D
## Puzzle starter: every click flips a tile and its neighbours. Light the whole grid.

const Kit = preload("res://scripts/kit.gd")

const N := 4
const GAP := 2.6
const LIT := Color(0.3, 0.88, 1.0)
const OFF := Color(0.11, 0.16, 0.25)

var tiles: Array = []
var camera: Camera3D
var hud: Label
var screen: CanvasLayer
var moves := 0
var playing := false


func _ready() -> void:
	Kit.use_arabic_font(self)
	add_child(Kit.environment(Color(0.02, 0.04, 0.08)))
	add_child(Kit.sun(1.1))
	camera = Kit.camera(Vector3(0.0, 14.0, 10.0), Vector3.ZERO)
	add_child(camera)
	hud = Kit.hud(self)
	screen = Kit.screen(self)
	add_child(Kit.floor(24.0, Color(0.06, 0.09, 0.15)))
	_build_grid()
	_scramble()
	Kit.show_screen(screen, "شبكة النور", "كل ضغطة بتقلب المربع واللي حواليه.\nخلّي كل المربعات منوّرة.", "ابدأ", _start)


func _build_grid() -> void:
	for r in N:
		for c in N:
			var tile := Kit.box(Vector3(2.0, 0.6, 2.0), OFF)
			tile.position = Vector3((float(c) - float(N - 1) * 0.5) * GAP, 0.3, (float(r) - float(N - 1) * 0.5) * GAP)
			add_child(tile)
			tiles.append({"node": tile, "r": r, "c": c, "on": false})


func _set_tile(tile: Dictionary, on: bool) -> void:
	tile["on"] = on
	var node: MeshInstance3D = tile["node"]
	node.material_override = Kit.mat(LIT if on else OFF, Color(0.04, 0.29, 0.39) if on else Color(0, 0, 0))


func _toggle(r: int, c: int) -> void:
	for tile in tiles:
		if int(tile["r"]) == r and int(tile["c"]) == c:
			_set_tile(tile, not bool(tile["on"]))
			return


func _scramble() -> void:
	for tile in tiles:
		_set_tile(tile, false)
	for i in 5:
		var r := randi() % N
		var c := randi() % N
		_toggle(r, c)
		_toggle(r - 1, c)
		_toggle(r + 1, c)
		_toggle(r, c - 1)
		_toggle(r, c + 1)
	moves = 0


func _start() -> void:
	_scramble()
	screen.visible = false
	playing = true


func _unhandled_input(event: InputEvent) -> void:
	if not playing:
		return
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var from := camera.project_ray_origin(event.position)
		var dir := camera.project_ray_normal(event.position)
		if absf(dir.y) < 0.001:
			return
		var t := -from.y / dir.y
		var hit := from + dir * t
		var r := int(round((hit.z / GAP) + float(N - 1) * 0.5))
		var c := int(round((hit.x / GAP) + float(N - 1) * 0.5))
		if r < 0 or r >= N or c < 0 or c >= N:
			return
		_toggle(r, c)
		_toggle(r - 1, c)
		_toggle(r + 1, c)
		_toggle(r, c - 1)
		_toggle(r, c + 1)
		moves += 1
		_check_win()


func _check_win() -> void:
	var lit := 0
	for tile in tiles:
		if tile["on"]:
			lit += 1
	if lit == N * N:
		playing = false
		Kit.show_screen(screen, "نوّرت الشبكة!", "خلصتها في %d حركة." % moves, "العب تاني", _start)


func _process(_delta: float) -> void:
	var lit := 0
	for tile in tiles:
		if tile["on"]:
			lit += 1
	hud.text = "الحركات: %d     المنوّر: %d / %d" % [moves, lit, N * N]
