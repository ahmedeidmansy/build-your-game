extends Node3D
## Starter game: a glowing cube collects gems in an arena before the timer runs out.
## Everything is built in code, so there is no asset pipeline and nothing to import.

const ARENA := 20.0
const SPEED := 8.0
const GRAVITY := -26.0
const JUMP := 9.0
const TOTAL := 8
const TIME_LIMIT := 60.0

var player: MeshInstance3D
var camera: Camera3D
var hud: Label
var overlay: CanvasLayer
var overlay_title: Label
var overlay_text: Label
var overlay_button: Button

var vel_y := 0.0
var score := 0
var time_left := TIME_LIMIT
var playing := false
var items: Array = []


func _ready() -> void:
	_build_world()
	_build_player()
	_build_items()
	_build_ui()
	_show_overlay("__TITLE__", "اجمع كل الجواهر قبل ما الوقت يخلص.\nWASD أو الأسهم للحركة، وSpace للقفز.", "ابدأ")


func _build_world() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0.03, 0.05, 0.09)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.45, 0.6, 0.85)
	e.ambient_light_energy = 0.7
	env.environment = e
	add_child(env)

	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-58.0, -32.0, 0.0)
	light.light_energy = 1.25
	add_child(light)

	var floor_mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(ARENA * 2.0 + 6.0, ARENA * 2.0 + 6.0)
	floor_mesh.mesh = plane
	var fm := StandardMaterial3D.new()
	fm.albedo_color = Color(0.07, 0.11, 0.18)
	fm.roughness = 1.0
	floor_mesh.material_override = fm
	add_child(floor_mesh)

	camera = Camera3D.new()
	add_child(camera)
	camera.position = Vector3(0.0, 13.0, 17.0)
	camera.look_at(Vector3.ZERO, Vector3.UP)


func _build_player() -> void:
	player = MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(1.2, 1.2, 1.2)
	player.mesh = box
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.3, 0.88, 1.0)
	m.emission_enabled = true
	m.emission = Color(0.04, 0.29, 0.39)
	player.material_override = m
	player.position = Vector3(0.0, 0.6, 0.0)
	add_child(player)


func _build_items() -> void:
	for i in TOTAL:
		var gem := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = 0.45
		sphere.height = 0.9
		gem.mesh = sphere
		var m := StandardMaterial3D.new()
		m.albedo_color = Color(1.0, 0.82, 0.4)
		m.emission_enabled = true
		m.emission = Color(0.35, 0.25, 0.0)
		gem.material_override = m
		gem.position = Vector3(
			randf_range(-ARENA + 3.0, ARENA - 3.0),
			0.9,
			randf_range(-ARENA + 3.0, ARENA - 3.0)
		)
		add_child(gem)
		items.append(gem)


func _build_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	hud = Label.new()
	hud.position = Vector2(26.0, 18.0)
	hud.add_theme_font_size_override("font_size", 22)
	layer.add_child(hud)
	_update_hud()

	overlay = CanvasLayer.new()
	add_child(overlay)
	var shade := ColorRect.new()
	shade.color = Color(0.02, 0.04, 0.08, 0.92)
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(shade)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(center)

	var col := VBoxContainer.new()
	col.custom_minimum_size = Vector2(560.0, 0.0)
	col.add_theme_constant_override("separation", 18)
	center.add_child(col)

	overlay_title = Label.new()
	overlay_title.add_theme_font_size_override("font_size", 40)
	overlay_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(overlay_title)

	overlay_text = Label.new()
	overlay_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	overlay_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(overlay_text)

	overlay_button = Button.new()
	overlay_button.custom_minimum_size = Vector2(240.0, 56.0)
	overlay_button.pressed.connect(_start_or_restart)
	col.add_child(overlay_button)


func _show_overlay(title: String, text: String, button: String) -> void:
	overlay_title.text = title
	overlay_text.text = text
	overlay_button.text = button
	overlay.visible = true
	playing = false


func _start_or_restart() -> void:
	if score >= TOTAL or time_left <= 0.0:
		_reset()
	overlay.visible = false
	playing = true


func _reset() -> void:
	score = 0
	time_left = TIME_LIMIT
	vel_y = 0.0
	player.position = Vector3(0.0, 0.6, 0.0)
	for gem in items:
		gem.visible = true
		gem.position = Vector3(
			randf_range(-ARENA + 3.0, ARENA - 3.0),
			0.9,
			randf_range(-ARENA + 3.0, ARENA - 3.0)
		)
	_update_hud()


func _update_hud() -> void:
	hud.text = "الجواهر: %d / %d     الوقت: %d" % [score, TOTAL, int(ceil(max(time_left, 0.0)))]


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

	if Input.is_key_pressed(KEY_SPACE) and player.position.y <= 0.61:
		vel_y = JUMP
	vel_y += GRAVITY * delta
	player.position.y += vel_y * delta
	if player.position.y <= 0.6:
		player.position.y = 0.6
		vel_y = 0.0

	var t := Time.get_ticks_msec() / 1000.0
	player.rotation.y = t * 1.4

	for gem in items:
		if not gem.visible:
			continue
		gem.rotation.y = t * 2.0
		if player.position.distance_to(gem.position) < 1.3:
			gem.visible = false
			score += 1
			if score >= TOTAL:
				_finish(true)
				return

	camera.position.x = lerpf(camera.position.x, player.position.x, minf(1.0, delta * 4.0))
	camera.position.z = lerpf(camera.position.z, player.position.z + 17.0, minf(1.0, delta * 4.0))
	camera.look_at(Vector3(player.position.x, 0.8, player.position.z), Vector3.UP)

	_update_hud()


func _finish(won: bool) -> void:
	playing = false
	if won:
		_show_overlay("كسبت!", "جمعت كل الجواهر.", "العب تاني")
	else:
		_show_overlay("خسرت", "الوقت خلص قبل ما تجمع الجواهر.", "جرّب تاني")
