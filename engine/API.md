# gamekit — the engine every generated game uses

Import it in the game file (the import map already points `gamekit` at this folder):

```html
<script type="importmap">
{"imports":{
  "three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
  "gamekit":"https://ahmedeidmansy.github.io/build-your-game/engine/gamekit.js"
}}
</script>
<script type="module">
import * as GK from 'gamekit';
</script>
```

`gamekit` already does the renderer, the loop, input, camera, physics, effects, sound, HUD and overlays.
**Never rebuild those by hand.** Do not import any other library, do not fetch any file, do not use `localStorage`
directly (use `GK.save`).

## Start

```js
const app = GK.start({
  camera: { type: 'third' | 'top' | 'fps', distance: 15, height: 8, lerp: 4, spin: 0.12, fogNear: 34, fogFar: 90 },
  fov: 58, background: 0x070b16, shadows: false
});
GK.buildWorld(app.scene, { size: 22, ground: true, grid: true, walls: false, groundColor: 0x111b2e, sky: 0x070b16 });
app.onUpdate((dt, time) => { /* your game, dt is seconds, clamped to 0.05 */ });
app.follow(object3D);        // camera target (third person follows it)
app.cameraType('top');       // 'third' | 'top' | 'fps'
app.pause(); app.resume(); app.stop();
app.scene / app.camera / app.renderer / app.time
```

The loop is already running and renders every frame; `onUpdate` is called once per frame.

## Input

```js
const a = GK.input.axis();          // {x, y} in -1..1 from WASD, arrows, gamepad, touch
GK.input.held('jump');              // jump | action | action2 | run | up | down | left | right
GK.input.pressed('jump');           // true only on the frame it went down
GK.touchControls({ jumpLabel: 'قفز', actionLabel: 'نار' });  // on-screen buttons for phones
```
`jump` is Space (and the on-screen jump button). Always call `GK.touchControls()` once.

## Props (all procedural, no files)

```js
GK.props.box(w, h, d, color, { emissive, metalness, roughness, map })
GK.props.sphere(r, color, opts)
GK.props.crystal(r, color)      // octahedron pickup
GK.props.coin(r, color)
GK.props.cone(r, h, color)
GK.props.cylinder(rt, rb, h, color)
GK.props.torus(r, tube, color)
GK.props.platform(w, d, h, color)   // flat slab, sits on y = h/2
GK.props.wall(w, h, color)
GK.props.tree(scale) / GK.props.rock(scale) / GK.props.cloud(scale) / GK.props.building(w, h, d, color)
GK.props.tank(color) / GK.props.ship(color)   // ready-made vehicles (Groups)
GK.props.ring(r, color)
```
Each returns a `THREE.Object3D` you add to `app.scene` and position yourself.

## Textures (canvas-generated)

```js
GK.textures.grid(color, bg, cells)  // also: noise, checker, gradient, metal, grass
GK.props.box(4, 0.2, 4, 0xffffff, { map: GK.textures.metal('#4a5a72') })
```

## Physics (hand-written, no library)

```js
const body = GK.physics.body(mesh, { height: 1, radius: 0.5, gravity: -26, bounce: 0 });
GK.physics.step(body, dt);          // gravity + ground clamp at y = height/2
GK.physics.jump(body, 9);           // returns true if it was on the ground
GK.physics.near(a, b, radius);      // horizontal distance test (x/z only)
GK.physics.overlap(a, b);           // needs userData.half = {x,y,z} on both
```

## Effects and sound (all synthesised)

```js
GK.fx.burst(app.scene, position, { color: 0xffd166, count: 18, speed: 7, life: 0.7, gravity: -14 });
GK.fx.shake(app.camera, 0.35, 0.25);
GK.sfx.coin(); GK.sfx.jump(); GK.sfx.hit(); GK.sfx.explode(); GK.sfx.shoot();
GK.sfx.beep(freq, dur); GK.sfx.win(); GK.sfx.lose();
```
Audio starts on the first click (the start button), which is why the game must open with an overlay.

## HUD and overlays

```js
const hud = GK.hud('');                       // fixed overlay, top corner
hud.set('النتيجة: <b>' + score + '</b>');      // HTML allowed
const ui = GK.overlay({ title, text, button: 'ابدأ', onStart: () => { playing = true; } });
ui.show('كسبت!', 'نص', 'العب تاني', restart);   // win/lose screen, same overlay
```

## Storage

```js
GK.save.set('best', 120); const best = GK.save.get('best', 0);
```

## Math

```js
GK.clamp(v,a,b) GK.lerp(a,b,t) GK.rand(a,b) GK.randInt(a,b) GK.pick(arr) GK.dist2(a,b) GK.damp(cur,target,lambda,dt)
GK.math.* holds the same functions.
```

## Rules the generated game must keep

1. One HTML file, one `<script type="module">`, only `three` + `gamekit` imports.
2. The file must open with a start overlay and end with a reachable win screen and lose screen, each with restart.
3. `playing` gates the update body; restart resets the world without reloading the page.
4. In-game text in the requested language; no `alert`, no `eval`, no `document.write`, no `localStorage`.
5. No `console.error` during normal play, no deprecated Three.js APIs (`THREE.Geometry` etc.).
