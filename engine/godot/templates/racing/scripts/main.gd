extends Node3D
## Racing starter: hold the throttle, steer around the ring, finish three laps before the clock.

const Kit = preload("res://scripts/kit.gd")

const RADIUS := 22.0
const LAPS := 3
const TIME_LIMIT := 60.0

var car: Node3D
var camera: Camera3D
var hud: Label
var screen: CanvasLayer
var rocks: Array = []

var angle := 0.0
var speed := 0.0
var laps := 0
var time_left := TIME_LIMIT
var playing := false


func _ready() -> void:
	Kit.use_arabic_font(self)
	add_child(Kit.environment(Color(0.07, 0.05, 0.03), Color(0.6, 0.5, 0.35)))
	add_child(Kit.sun(1.2))
	add_child(Kit.floor(80.0, Color(0.16, 0.13, 0.09)))
	camera = Kit.camera(Vector3(0.0, 7.0, RADIUS + 13.0), Vector3(0.0, 0.0, RADIUS))
	add_child(camera)
	hud = Kit.hud(self)
	screen = Kit.screen(self)

	var ring := Kit.cylinder(RADIUS + 3.0, 0.2, Color(0.22, 0.22, 0.26))
	ring.position.y = 0.1
	add_child(ring)
	var inner := Kit.cylinder(RADIUS - 3.0, 0.24, Color(0.16, 0.13, 0.09))
	inner.position.y = 0.12
	add_child(inner)

	car = Kit.box(Vector3(1.6, 0.7, 2.8), Color(1.0, 0.33, 0.44), Color(0.23, 0.04, 0.08))
	car.position = Vector3(0.0, 0.4, RADIUS)
	add_child(car)

	for i in 6:
		var a := randf() * TAU
		var r := Kit.rock(0.9)
		r.position = Vector3(sin(a) * (RADIUS + randf_range(-1.5, 1.5)), 0.4, cos(a) * (RADIUS + randf_range(-1.5, 1.5)))
		add_child(r)
		rocks.append(r)

	Kit.show_screen(screen, "حلبة الصحراء", "لفّ ٣ لفّات في أقل من ٦٠ ثانية.\nيمين وشمال للتوجيه، وفوق أو Space للسرعة.", "ابدأ", _start)


func _start() -> void:
	angle = 0.0
	speed = 0.0
	laps = 0
	time_left = TIME_LIMIT
	screen.visible = false
	playing = true


func _process(delta: float) -> void:
	if not playing:
		return

	time_left -= delta
	if time_left <= 0.0:
		_finish(false)
		return

	var steer := 0.0
	if Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A):
		steer -= 1.0
	if Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D):
		steer += 1.0
	var throttle := Input.is_key_pressed(KEY_UP) or Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_SPACE)
	var target := 16.0 if throttle else 6.0
	speed = lerpf(speed, target, minf(1.0, delta * 2.2))

	angle += (speed / RADIUS) * delta * (1.0 + steer * 0.25)
	var pos := Vector3(sin(angle) * RADIUS, 0.4, cos(angle) * RADIUS)
	car.position = pos
	car.rotation.y = angle + PI
	car.rotation.z = -steer * 0.12

	var done := int(absf(angle) / TAU)
	if done > laps:
		laps = done

	for rock in rocks:
		var node: Node3D = rock
		if pos.distance_to(node.position) < 2.0:
			speed = 2.0
			angle -= 0.12

	camera.position = Vector3(pos.x * 0.55, 7.0, pos.z * 0.55 + 13.0)
	camera.look_at(pos, Vector3.UP)

	hud.text = "اللفّات: %d / %d     الوقت: %d     السرعة: %d" % [laps, LAPS, int(ceil(maxf(time_left, 0.0))), int(speed * 6.0)]

	if laps >= LAPS:
		_finish(true)


func _finish(won: bool) -> void:
	playing = false
	if won:
		Kit.show_screen(screen, "وصلت!", "خلصت ٣ لفّات.", "العب تاني", _start)
	else:
		Kit.show_screen(screen, "خسرت", "الوقت خلص.", "جرّب تاني", _start)
