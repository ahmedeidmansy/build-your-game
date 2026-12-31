extends Node3D
## Platformer starter: run and jump across platforms, collect every gem before the timer ends.

const Kit = preload("res://scripts/kit.gd")

const ARENA := 20.0
const SPEED := 8.0
const GRAVITY := -26.0
const JUMP := 10.0
const TIME_LIMIT := 60.0

var player: MeshInstance3D
var camera: Camera3D
var hud: Label
var screen: CanvasLayer
var platforms: Array = []
var gems: Array = []

var vel_y := 0.0
var on_floor := true
var score := 0
var time_left := TIME_LIMIT
var playing := false


func _ready() -> void:
	Kit.use_arabic_font(self)
	add_child(Kit.environment(Color(0.03, 0.05, 0.09)))
	add_child(Kit.sun())
	camera = Kit.camera(Vector3(0.0, 9.0, 17.0), Vector3.ZERO)
	add_child(camera)
	hud = Kit.hud(self)
	screen = Kit.screen(self)
	_build_level()
	Kit.show_screen(screen, "قفزة النور", "اجمع كل النجوم قبل ما الوقت يخلص.\nالأسهم أو WASD للحركة، وSpace للقفز.", "ابدأ", _start)


func _build_level() -> void:
	for p in platforms:
		p.queue_free()
	for g in gems:
		g.queue_free()
	platforms.clear()
	gems.clear()

	var ground := Kit.floor(ARENA * 2.0 + 6.0, Color(0.07, 0.11, 0.18))
	ground.position.y = 0.0
	add_child(ground)
	platforms.append({"node": ground, "top": 0.0, "w": ARENA * 2.0, "d": ARENA * 2.0})

	for i in 9:
		var top: float = [1.6, 3.2, 4.8][randi() % 3]
		var w := randf_range(3.0, 5.0)
		var d := randf_range(3.0, 5.0)
		var slab := Kit.box(Vector3(w, 0.4, d), Color(0.17, 0.23, 0.32))
		slab.position = Vector3(randf_range(-16.0, 16.0), top, randf_range(-16.0, 16.0))
		add_child(slab)
		platforms.append({"node": slab, "top": top + 0.2, "w": w, "d": d})
		var g := Kit.gem(0.4, Color(1.0, 0.82, 0.4), Color(0.35, 0.25, 0.0))
		g.position = Vector3(slab.position.x, top + 0.9, slab.position.z)
		add_child(g)
		gems.append({"node": g, "taken": false})

	player = Kit.box(Vector3(1.2, 1.2, 1.2), Color(0.3, 0.88, 1.0), Color(0.04, 0.29, 0.39))
	player.position = Vector3(0.0, 0.6, 0.0)
	add_child(player)


func _start() -> void:
	score = 0
	time_left = TIME_LIMIT
	vel_y = 0.0
	player.position = Vector3(0.0, 0.6, 0.0)
	for g in gems:
		g["taken"] = false
		g["node"].visible = true
	screen.visible = false
	playing = true


func _process(delta: float) -> void:
	if not playing:
		return

	time_left -= delta
	if time_left <= 0.0:
		_finish(false)
		return

	var dir := Vector3.ZERO
	if Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A):
		dir.x -= 1.0
	if Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D):
		dir.x += 1.0
	if Input.is_key_pressed(KEY_UP) or Input.is_key_pressed(KEY_W):
		dir.z -= 1.0
	if Input.is_key_pressed(KEY_DOWN) or Input.is_key_pressed(KEY_S):
		dir.z += 1.0
	if dir.length() > 0.0:
		dir = dir.normalized()
	player.position.x = clampf(player.position.x + dir.x * SPEED * delta, -ARENA, ARENA)
	player.position.z = clampf(player.position.z + dir.z * SPEED * delta, -ARENA, ARENA)

	if Input.is_key_pressed(KEY_SPACE) and on_floor:
		vel_y = JUMP
		on_floor = false
	vel_y += GRAVITY * delta
	player.position.y += vel_y * delta

	var support := -50.0
	for p in platforms:
		var n: Node3D = p["node"]
		var inside_x: bool = absf(player.position.x - n.position.x) <= float(p["w"]) * 0.5 + 0.45
		var inside_z: bool = absf(player.position.z - n.position.z) <= float(p["d"]) * 0.5 + 0.45
		if inside_x and inside_z and float(p["top"]) <= player.position.y + 0.5 and float(p["top"]) > support:
			support = float(p["top"])
	if player.position.y - 0.5 <= support:
		player.position.y = support + 0.5
		vel_y = 0.0
		on_floor = true
	else:
		on_floor = false

	var t := Time.get_ticks_msec() / 1000.0
	player.rotation.y = t * 1.4
	for g in gems:
		if g["taken"]:
			continue
		var node: Node3D = g["node"]
		node.rotation.y = t * 2.0
		if player.position.distance_to(node.position) < 1.3:
			g["taken"] = true
			node.visible = false
			score += 1
			if score >= gems.size():
				_finish(true)
				return

	camera.position.x = lerpf(camera.position.x, player.position.x, minf(1.0, delta * 4.0))
	camera.position.z = lerpf(camera.position.z, player.position.z + 17.0, minf(1.0, delta * 4.0))
	camera.look_at(Vector3(player.position.x, 0.8, player.position.z), Vector3.UP)

	hud.text = "النجوم: %d / %d     الوقت: %d" % [score, gems.size(), int(ceil(maxf(time_left, 0.0)))]


func _finish(won: bool) -> void:
	playing = false
	if won:
		Kit.show_screen(screen, "كسبت!", "جمعت كل النجوم.", "العب تاني", _start)
	else:
		Kit.show_screen(screen, "خسرت", "الوقت خلص قبل ما تجمع النجوم.", "جرّب تاني", _start)
