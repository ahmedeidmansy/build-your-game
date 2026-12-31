extends Node3D
## Shooter starter: hold the line, shoot 15 attackers before three of them get past you.

const Kit = preload("res://scripts/kit.gd")

const SPEED := 13.0
const BULLET_SPEED := 36.0
const TARGET := 15
const COOLDOWN := 0.18

var player: Node3D
var hud: Label
var screen: CanvasLayer
var bullets: Array = []
var enemies: Array = []

var score := 0
var lives := 3
var cool := 0.0
var spawn_in := 1.0
var playing := false


func _ready() -> void:
	Kit.use_arabic_font(self)
	add_child(Kit.environment(Color(0.02, 0.04, 0.08)))
	add_child(Kit.sun(1.1))
	add_child(Kit.camera(Vector3(0.0, 17.0, 15.0), Vector3(0.0, 0.0, -2.0)))
	hud = Kit.hud(self)
	screen = Kit.screen(self)
	player = Kit.ship(Color(0.62, 0.85, 1.0))
	player.position = Vector3(0.0, 1.2, 12.0)
	add_child(player)
	Kit.show_screen(screen, "حارس الساحل", "اضرب ١٥ هدف قبل ما ٣ يعدّوا الخط.\nيمين وشمال للحركة، وSpace للضرب.", "ابدأ", _start)


func _start() -> void:
	for b in bullets:
		b.queue_free()
	for e in enemies:
		e.queue_free()
	bullets.clear()
	enemies.clear()
	score = 0
	lives = 3
	cool = 0.0
	spawn_in = 1.0
	player.position = Vector3(0.0, 1.2, 12.0)
	screen.visible = false
	playing = true


func _spawn_enemy() -> void:
	var e := Kit.box(Vector3(1.3, 1.3, 1.3), Color(1.0, 0.33, 0.44), Color(0.29, 0.04, 0.09))
	e.position = Vector3(randf_range(-14.0, 14.0), 1.2, -18.0)
	add_child(e)
	enemies.append({"node": e, "speed": randf_range(3.5, 6.5)})


func _process(delta: float) -> void:
	if not playing:
		return

	var move := 0.0
	if Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A):
		move -= 1.0
	if Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D):
		move += 1.0
	player.position.x = clampf(player.position.x + move * SPEED * delta, -17.0, 17.0)
	player.rotation.z = -move * 0.3

	cool -= delta
	if Input.is_key_pressed(KEY_SPACE) and cool <= 0.0:
		cool = COOLDOWN
		var b := Kit.box(Vector3(0.2, 0.2, 1.4), Color(1.0, 0.82, 0.4), Color(0.42, 0.29, 0.0))
		b.position = player.position
		add_child(b)
		bullets.append({"node": b})

	for i in range(bullets.size() - 1, -1, -1):
		var b: Node3D = bullets[i]["node"]
		b.position.z -= BULLET_SPEED * delta
		if b.position.z < -22.0:
			b.queue_free()
			bullets.remove_at(i)

	spawn_in -= delta
	if spawn_in <= 0.0 and enemies.size() < 7:
		spawn_in = randf_range(0.7, 1.5)
		_spawn_enemy()

	for i in range(enemies.size() - 1, -1, -1):
		var e: Node3D = enemies[i]["node"]
		e.position.z += float(enemies[i]["speed"]) * delta
		e.rotation.y += delta * 1.4
		var hit := false
		for j in range(bullets.size() - 1, -1, -1):
			var b: Node3D = bullets[j]["node"]
			if e.position.distance_to(b.position) < 1.4:
				b.queue_free()
				bullets.remove_at(j)
				hit = true
				break
		if hit:
			e.queue_free()
			enemies.remove_at(i)
			score += 1
			continue
		if e.position.z > 16.0:
			e.queue_free()
			enemies.remove_at(i)
			lives -= 1
			if lives <= 0:
				_finish(false)
				return

	if score >= TARGET:
		_finish(true)
		return

	hud.text = "النتيجة: %d / %d     القلوب: %d" % [score, TARGET, lives]


func _finish(won: bool) -> void:
	playing = false
	if won:
		Kit.show_screen(screen, "كسبت!", "دافعت عن الساحل.", "العب تاني", _start)
	else:
		Kit.show_screen(screen, "خسرت", "العدو عدّى الخط.", "جرّب تاني", _start)
