// gamekit.js — the ready-made engine behind Build Your Game.
// One import gives a generated game: renderer + loop, input (keyboard, touch, gamepad),
// camera rigs, hand-written physics, particles, synthesised sound, procedural props,
// canvas textures, HUD, overlays and safe storage.
//
//   import * as GK from 'gamekit';
//   const app = GK.start({ camera: { type: 'third', distance: 12, height: 8 } });
//   const world = GK.world({ size: 40, walls: true });
//   app.onUpdate((dt, t) => { ... });
//
// Everything here is procedural: no external files, no assets to download, no licences.

import * as THREE from 'three';

// ---------------------------------------------------------------- math

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
export const math = { clamp, lerp, rand, randInt, pick, dist2, damp };

// ---------------------------------------------------------------- storage (sandbox-safe)

const memory = new Map();
export const save = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem('byg:' + key); return v === null ? (memory.has(key) ? memory.get(key) : fallback) : JSON.parse(v); }
    catch { return memory.has(key) ? memory.get(key) : fallback; }
  },
  set(key, value) {
    memory.set(key, value);
    try { localStorage.setItem('byg:' + key, JSON.stringify(value)); } catch { /* sandboxed frame */ }
  },
  clear(key) {
    memory.delete(key);
    try { localStorage.removeItem('byg:' + key); } catch {}
  }
};

// ---------------------------------------------------------------- input

const keys = new Set();
const pressedThisFrame = new Set();
const touch = { x: 0, y: 0, jump: false };
let gamepad = null;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', KeyJ: 'action', KeyE: 'action', KeyK: 'action2', ShiftLeft: 'run', KeyR: 'restart'
};

function onKeyDown(e) {
  const k = KEYMAP[e.code];
  if (!k) return;
  if (!keys.has(k)) pressedThisFrame.add(k);
  keys.add(k);
  if (['jump', 'up', 'down', 'left', 'right'].includes(k)) e.preventDefault();
}
function onKeyUp(e) {
  const k = KEYMAP[e.code];
  if (k) keys.delete(k);
}

export const input = {
  init() {
    addEventListener('keydown', onKeyDown);
    addEventListener('keyup', onKeyUp);
    addEventListener('blur', () => keys.clear());
  },
  axis() {
    let x = 0, y = 0;
    if (keys.has('left') || touch.x < -0.25) x -= 1;
    if (keys.has('right') || touch.x > 0.25) x += 1;
    if (keys.has('up') || touch.y < -0.25) y -= 1;
    if (keys.has('down') || touch.y > 0.25) y += 1;
    const gp = readPad();
    if (gp) { x += gp.x; y += gp.y; }
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  },
  held: k => keys.has(k) || (k === 'jump' && touch.jump) || (k === 'jump' && !!gamepad && gamepad.jump),
  pressed(k) { return pressedThisFrame.has(k); },
  endFrame() { pressedThisFrame.clear(); },
  touch: (x, y, jump) => { touch.x = x; touch.y = y; if (jump !== undefined) touch.jump = jump; }
};

function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = pads && pads[0];
  if (!p) { gamepad = null; return null; }
  const dz = v => (Math.abs(v) < 0.18 ? 0 : v);
  const x = dz(p.axes[0] || 0), y = dz(p.axes[1] || 0);
  gamepad = { jump: !!(p.buttons[0] && p.buttons[0].pressed) };
  return x || y ? { x, y } : null;
}

// on-screen controls, so every generated game works on a phone
export function touchControls(opts = {}) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset-inline-start:16px;bottom:16px;display:grid;grid-template-columns:repeat(3,58px);' +
    'grid-template-rows:repeat(2,58px);gap:8px;z-index:20;opacity:.92;touch-action:none';
  const mk = (label, area, on, off) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'grid-area:' + area + ';border:1px solid rgba(120,190,255,.35);background:rgba(10,22,40,.72);' +
      'color:#dff1ff;border-radius:14px;font:600 18px system-ui;touch-action:none;cursor:pointer';
    const down = e => { e.preventDefault(); on(); b.style.background = 'rgba(77,225,255,.35)'; };
    const up = e => { e.preventDefault(); off(); b.style.background = 'rgba(10,22,40,.72)'; };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
    wrap.appendChild(b);
    return b;
  };
  const set = (k, v) => { if (v) keys.add(k); else keys.delete(k); };
  mk('▲', '1/2', () => set('up', true), () => set('up', false));
  mk('◀', '2/1', () => set('left', true), () => set('left', false));
  mk('▼', '2/2', () => set('down', true), () => set('down', false));
  mk('▶', '2/3', () => set('right', true), () => set('right', false));
  mk(opts.jumpLabel || 'قفز', '1/3', () => { touch.jump = true; pressedThisFrame.add('jump'); }, () => { touch.jump = false; });
  if (opts.actionLabel) mk(opts.actionLabel, '1/1', () => { pressedThisFrame.add('action'); keys.add('action'); }, () => keys.delete('action'));
  document.body.appendChild(wrap);
  return wrap;
}

// ---------------------------------------------------------------- sound (synthesised, no files)

let actx = null;
function audio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { actx = new AC(); } catch { return null; }
  }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}

function tone({ freq = 440, to = null, dur = 0.12, type = 'sine', gain = 0.15, delay = 0 } = {}) {
  const ctx = audio();
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.25, gain = 0.2, filter = 900 } = {}) {
  const ctx = audio();
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'lowpass';
  bp.frequency.value = filter;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start();
}

export const sfx = {
  unlock: () => audio(),
  beep: (freq = 660, dur = 0.1) => tone({ freq, dur, type: 'square', gain: 0.08 }),
  coin: () => { tone({ freq: 880, dur: 0.08, type: 'triangle', gain: 0.12 }); tone({ freq: 1320, dur: 0.1, type: 'triangle', gain: 0.1, delay: 0.07 }); },
  jump: () => tone({ freq: 320, to: 620, dur: 0.14, type: 'sine', gain: 0.1 }),
  hit: () => { noise({ dur: 0.18, gain: 0.25, filter: 700 }); tone({ freq: 180, to: 70, dur: 0.18, type: 'sawtooth', gain: 0.12 }); },
  explode: () => { noise({ dur: 0.55, gain: 0.32, filter: 420 }); tone({ freq: 120, to: 40, dur: 0.5, type: 'sawtooth', gain: 0.16 }); },
  win: () => [0, 0.12, 0.24, 0.4].forEach((d, i) => tone({ freq: [523, 659, 784, 1046][i], dur: 0.18, type: 'triangle', gain: 0.12, delay: d })),
  lose: () => [0, 0.16, 0.34].forEach((d, i) => tone({ freq: [392, 311, 233][i], dur: 0.26, type: 'sawtooth', gain: 0.1, delay: d })),
  shoot: () => tone({ freq: 900, to: 300, dur: 0.07, type: 'square', gain: 0.06 }),
  engine: (on, freq = 90) => { if (on) tone({ freq, dur: 0.3, type: 'sawtooth', gain: 0.05 }); }
};

// ---------------------------------------------------------------- textures (canvas, no files)

function canvasTexture(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

export const textures = {
  grid: (color = '#1e3f63', bg = '#0e1626', cells = 8) => canvasTexture(256, (g, s) => {
    g.fillStyle = bg; g.fillRect(0, 0, s, s);
    g.strokeStyle = color; g.lineWidth = 2;
    const step = s / cells;
    for (let i = 0; i <= cells; i++) {
      g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, s); g.stroke();
      g.beginPath(); g.moveTo(0, i * step); g.lineTo(s, i * step); g.stroke();
    }
  }),
  noise: (base = '#2a3550', spread = 26) => canvasTexture(256, (g, s) => {
    const c = new THREE.Color(base);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const d = (Math.random() - 0.5) * spread;
      g.fillStyle = 'rgb(' + clamp((c.r * 255 + d) | 0, 0, 255) + ',' + clamp((c.g * 255 + d) | 0, 0, 255) + ',' + clamp((c.b * 255 + d) | 0, 0, 255) + ')';
      g.fillRect(x, y, 1, 1);
    }
  }),
  checker: (a = '#182238', b = '#0e1626', cells = 8) => canvasTexture(256, (g, s) => {
    const step = s / cells;
    for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
      g.fillStyle = (x + y) % 2 ? a : b;
      g.fillRect(x * step, y * step, step, step);
    }
  }),
  gradient: (top = '#1b2a4a', bottom = '#070b16') => canvasTexture(256, (g, s) => {
    const grd = g.createLinearGradient(0, 0, 0, s);
    grd.addColorStop(0, top); grd.addColorStop(1, bottom);
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
  }),
  metal: (base = '#4a5a72') => canvasTexture(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 400; i++) {
      g.strokeStyle = 'rgba(255,255,255,' + (Math.random() * 0.08) + ')';
      g.beginPath();
      const y = Math.random() * s;
      g.moveTo(0, y); g.lineTo(s, y + (Math.random() - 0.5) * 6); g.stroke();
    }
  }),
  grass: (base = '#1f3a25') => canvasTexture(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = 'rgba(' + (40 + Math.random() * 60 | 0) + ',' + (90 + Math.random() * 90 | 0) + ',60,.5)';
      const x = Math.random() * s, y = Math.random() * s;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 4, y - 4 - Math.random() * 6); g.stroke();
    }
  })
};

// ---------------------------------------------------------------- procedural props

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.75,
    metalness: opts.metalness ?? 0.15,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    map: opts.map || null,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1
  });
}

const prop = (geo, material, opts = {}) => {
  const m = new THREE.Mesh(geo, material);
  if (opts.y !== undefined) m.position.y = opts.y;
  m.castShadow = !!opts.cast;
  m.receiveShadow = !!opts.receive;
  return m;
};

export const props = {
  box: (w = 1, h = 1, d = 1, color = 0x4de1ff, opts = {}) => prop(new THREE.BoxGeometry(w, h, d), mat(color, opts), opts),
  sphere: (r = 0.6, color = 0xffffff, opts = {}) => prop(new THREE.SphereGeometry(r, 18, 14), mat(color, opts), opts),
  crystal: (r = 0.5, color = 0xffd166, opts = {}) => prop(new THREE.OctahedronGeometry(r, 0), mat(color, { emissive: 0x5a3f00, metalness: 0.7, roughness: 0.25, ...opts }), opts),
  coin: (r = 0.35, color = 0xffcf4d) => prop(new THREE.CylinderGeometry(r, r, 0.09, 18), mat(color, { metalness: 0.85, roughness: 0.2, emissive: 0x3a2a00 }), { y: 0.5 }),
  cone: (r = 0.5, h = 1.2, color = 0x9be7ff, opts = {}) => prop(new THREE.ConeGeometry(r, h, 16), mat(color, opts), opts),
  cylinder: (rt = 0.4, rb = 0.5, h = 1, color = 0x8899aa, opts = {}) => prop(new THREE.CylinderGeometry(rt, rb, h, 18), mat(color, opts), opts),
  torus: (r = 0.6, tube = 0.16, color = 0x7c5cff) => prop(new THREE.TorusGeometry(r, tube, 10, 24), mat(color, { metalness: 0.6 }), {}),
  tree: (scale = 1) => {
    const g = new THREE.Group();
    const trunk = prop(new THREE.CylinderGeometry(0.16 * scale, 0.22 * scale, 1.4 * scale, 8), mat(0x6b4a2f, { roughness: 1 }), { y: 0.7 * scale });
    const crown = prop(new THREE.ConeGeometry(0.95 * scale, 1.9 * scale, 9), mat(0x2f6b3a, { roughness: 1 }), { y: 2.1 * scale });
    const crown2 = prop(new THREE.ConeGeometry(0.7 * scale, 1.4 * scale, 9), mat(0x3a8047, { roughness: 1 }), { y: 3.0 * scale });
    g.add(trunk, crown, crown2);
    return g;
  },
  rock: (scale = 1) => {
    const m = prop(new THREE.DodecahedronGeometry(0.7 * scale, 0), mat(0x59616e, { roughness: 1, flatShading: true }), { y: 0.4 * scale });
    m.rotation.set(Math.random(), Math.random(), Math.random());
    return m;
  },
  building: (w = 3, h = 6, d = 3, color = 0x243449) => {
    const g = new THREE.Group();
    const body = prop(new THREE.BoxGeometry(w, h, d), mat(color, { roughness: 0.9 }), { y: h / 2 });
    const roof = prop(new THREE.BoxGeometry(w * 1.06, 0.22, d * 1.06), mat(0x1a2536, { roughness: 0.9 }), { y: h + 0.11 });
    g.add(body, roof);
    const windows = Math.max(1, Math.floor(h / 2));
    for (let i = 0; i < windows; i++) {
      const win = prop(new THREE.BoxGeometry(w * 0.7, 0.24, 0.05), mat(0xffd166, { emissive: 0x554000, emissiveIntensity: 0.7, roughness: 0.4 }), { y: 1.1 + i * 2 });
      win.position.z = d / 2 + 0.03;
      g.add(win);
    }
    return g;
  },
  tank: (color = 0x3f6b3a) => {
    const g = new THREE.Group();
    g.add(prop(new THREE.BoxGeometry(2.2, 0.6, 3), mat(color, { roughness: 0.85 }), { y: 0.45 }));
    g.add(prop(new THREE.BoxGeometry(1.6, 0.7, 1.4), mat(color, { roughness: 0.8 }), { y: 1.1 }));
    const barrel = prop(new THREE.CylinderGeometry(0.1, 0.1, 1.8, 10), mat(0x2a2f38, { metalness: 0.7 }), { y: 1.15 });
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 1.4;
    g.add(barrel);
    [-0.95, 0.95].forEach(x => {
      [-1.0, 1.0].forEach(z => {
        const wheel = prop(new THREE.CylinderGeometry(0.35, 0.35, 0.28, 12), mat(0x1c222b, { roughness: 1 }), { y: 0.35 });
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.35, z);
        g.add(wheel);
      });
    });
    return g;
  },
  ship: (color = 0x9fd8ff) => {
    const g = new THREE.Group();
    const body = prop(new THREE.ConeGeometry(0.42, 2.2, 12), mat(color, { metalness: 0.6, roughness: 0.35 }), {});
    body.rotation.x = -Math.PI / 2;
    g.add(body);
    const wing = prop(new THREE.BoxGeometry(2.2, 0.08, 0.7), mat(0x5f7793, { metalness: 0.5 }), {});
    wing.position.z = 0.35;
    g.add(wing);
    const fin = prop(new THREE.BoxGeometry(0.08, 0.5, 0.6), mat(0x5f7793, { metalness: 0.5 }), {});
    fin.position.set(0, 0.3, 0.7);
    g.add(fin);
    return g;
  },
  platform: (w = 3, d = 3, h = 0.4, color = 0x2c3a52) => prop(new THREE.BoxGeometry(w, h, d), mat(color, { roughness: 0.9 }), { y: h / 2 }),
  wall: (w = 4, h = 1.6, color = 0x17263d) => prop(new THREE.BoxGeometry(w, h, 0.6), mat(color, { roughness: 1 }), { y: h / 2 }),
  cloud: (scale = 1) => {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const s = prop(new THREE.SphereGeometry(rand(0.8, 1.5) * scale, 10, 8), mat(0xdfe9f7, { roughness: 1, transparent: true, opacity: 0.75 }), {});
      s.position.set(rand(-1.6, 1.6) * scale, rand(-0.2, 0.4) * scale, rand(-0.8, 0.8) * scale);
      g.add(s);
    }
    return g;
  },
  ring: (r = 1.2, color = 0x4de1ff) => {
    const m = prop(new THREE.TorusGeometry(r, 0.07, 8, 30), mat(color, { emissive: color, emissiveIntensity: 0.6 }), {});
    m.rotation.x = Math.PI / 2;
    return m;
  }
};

// ---------------------------------------------------------------- effects

const fxSystems = [];

export const fx = {
  burst(scene, position, { color = 0xffd166, count = 18, speed = 7, size = 0.12, life = 0.7, gravity = -14 } = {}) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      pos[i * 3] = position.x; pos[i * 3 + 1] = position.y; pos[i * 3 + 2] = position.z;
      const dir = new THREE.Vector3(rand(-1, 1), rand(0.1, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1));
      vel.push(dir);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false }));
    scene.add(points);
    const sys = { points, vel, t: 0, life, gravity };
    fxSystems.push(sys);
    return sys;
  },
  update(dt) {
    for (let i = fxSystems.length - 1; i >= 0; i--) {
      const s = fxSystems[i];
      s.t += dt;
      const arr = s.points.geometry.attributes.position.array;
      for (let j = 0; j < s.vel.length; j++) {
        s.vel[j].y += s.gravity * dt;
        arr[j * 3] += s.vel[j].x * dt;
        arr[j * 3 + 1] += s.vel[j].y * dt;
        arr[j * 3 + 2] += s.vel[j].z * dt;
      }
      s.points.geometry.attributes.position.needsUpdate = true;
      s.points.material.opacity = clamp(1 - s.t / s.life, 0, 1);
      if (s.t >= s.life) {
        s.points.parent && s.points.parent.remove(s.points);
        s.points.geometry.dispose();
        s.points.material.dispose();
        fxSystems.splice(i, 1);
      }
    }
  },
  shake(camera, amount = 0.35, time = 0.25) {
    const base = camera.position.clone();
    const t0 = performance.now();
    const step = () => {
      const k = (performance.now() - t0) / 1000;
      if (k > time) { camera.position.copy(base); return; }
      camera.position.set(base.x + rand(-amount, amount) * (1 - k / time), base.y + rand(-amount, amount) * (1 - k / time), base.z + rand(-amount, amount) * (1 - k / time));
      requestAnimationFrame(step);
    };
    step();
  }
};

// ---------------------------------------------------------------- physics

export const physics = {
  // A tiny kinematic body: position, velocity, gravity and ground clamping.
  body(object3d, { radius = 0.6, height = 1.2, gravity = -26, bounce = 0 } = {}) {
    return { object: object3d, radius, height, gravity, bounce, vy: 0, onGround: true, vx: 0, vz: 0 };
  },
  step(body, dt, groundY = 0) {
    body.vy += body.gravity * dt;
    body.object.position.y += body.vy * dt;
    if (body.object.position.y <= groundY + body.height / 2) {
      body.object.position.y = groundY + body.height / 2;
      if (body.vy < -2 && body.bounce > 0) body.vy = -body.vy * body.bounce;
      else body.vy = 0;
      body.onGround = true;
    } else {
      body.onGround = false;
    }
  },
  jump(body, power = 9) {
    if (body.onGround) { body.vy = power; body.onGround = false; return true; }
    return false;
  },
  // sphere-vs-sphere, ignoring Y so a jump does not make you miss everything
  near(a, b, radius) {
    const ax = a.position ? a.position : a, bx = b.position ? b.position : b;
    return Math.hypot(ax.x - bx.x, ax.z - bx.z) < radius;
  },
  overlap(a, b) {
    const pa = a.position || a, pb = b.position || b;
    const halfA = a.userData && a.userData.half, halfB = b.userData && b.userData.half;
    if (!halfA || !halfB) return physics.near(a, b, 1);
    return Math.abs(pa.x - pb.x) < halfA.x + halfB.x &&
           Math.abs(pa.y - pb.y) < halfA.y + halfB.y &&
           Math.abs(pa.z - pb.z) < halfA.z + halfB.z;
  }
};

// ---------------------------------------------------------------- world

export function world({ size = 40, ground = true, groundColor = 0x111b2e, grid = true, walls = false, wallColor = 0x17263d, sky = 0x070b16 } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(sky);
  if (ground) {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 2 + 6, size * 2 + 6),
      new THREE.MeshStandardMaterial({ color: groundColor, roughness: 1, metalness: 0 })
    );
    g.rotation.x = -Math.PI / 2;
    g.receiveShadow = true;
    scene.add(g);
  }
  if (grid) {
    const helper = new THREE.GridHelper(size * 2, Math.round(size), 0x1e3f63, 0x142a44);
    helper.position.y = 0.02;
    scene.add(helper);
  }
  if (walls) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(size * 2 + 2, 1.6, 0.8), new THREE.MeshStandardMaterial({ color: wallColor, roughness: 1 }));
    const make = (x, z, rotY) => { const m = w.clone(); m.position.set(x, 0.8, z); m.rotation.y = rotY; scene.add(m); };
    make(0, -size - 1, 0);
    make(0, size + 1, 0);
    make(-size - 1, 0, Math.PI / 2);
    make(size + 1, 0, Math.PI / 2);
  }
  return scene;
}

// Add the standard ground/grid/walls into a scene that already exists (the one from start()).
export function buildWorld(scene, opts = {}) {
  const tmp = world(opts);
  tmp.children.slice().forEach(c => { tmp.remove(c); scene.add(c); });
  return scene;
}

// ---------------------------------------------------------------- HUD + overlays

export function hud(html = '') {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset-inline-start:14px;top:12px;font:500 14px/1.7 system-ui,Tahoma,sans-serif;' +
    'color:#eaf3ff;text-shadow:0 2px 6px #000;pointer-events:none;z-index:15;white-space:pre-line';
  el.innerHTML = html;
  document.body.appendChild(el);
  return {
    set(next) { el.innerHTML = next; },
    text(next) { el.textContent = next; },
    show(on) { el.style.display = on ? 'block' : 'none'; }
  };
}

export function overlay({ title, text, button = 'ابدأ', onStart = null, className = '' } = {}) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:25;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
    'gap:14px;text-align:center;padding:24px;background:radial-gradient(circle at 50% 40%,rgba(12,22,40,.82),rgba(3,6,12,.96));' +
    'font-family:system-ui,Tahoma,sans-serif;color:#eaf3ff';
  el.innerHTML = '<h1 style="margin:0;font-size:clamp(24px,6vw,44px);letter-spacing:-.02em"></h1>' +
    '<p style="margin:0;max-width:520px;color:#a9bcd8;line-height:1.8;white-space:pre-line"></p>' +
    '<button style="margin-top:8px;border:0;border-radius:12px;padding:14px 34px;font:700 16px system-ui;cursor:pointer;' +
    'color:#04121a;background:linear-gradient(135deg,#4de1ff,#7c5cff)"></button>';
  el.querySelector('h1').textContent = title;
  el.querySelector('p').textContent = text || '';
  const btn = el.querySelector('button');
  btn.textContent = button;
  btn.addEventListener('click', () => { sfx.unlock(); el.remove(); onStart && onStart(); });
  document.body.appendChild(el);
  return {
    el,
    close: () => el.remove(),
    show: (t, body, label = 'العب تاني', cb = onStart) => {
      el.querySelector('h1').textContent = t;
      el.querySelector('p').textContent = body || '';
      btn.textContent = label;
      btn.onclick = () => { el.remove(); cb && cb(); };
      document.body.appendChild(el);
    }
  };
}

// ---------------------------------------------------------------- the app

export function start({ camera = {}, gravity = -26, background = null, fov = 58, shadows = false } = {}) {
  const scene = world({ size: camera.arena || 40, ground: false, grid: false });
  scene.background = new THREE.Color(background ?? 0x070b16);
  scene.fog = new THREE.Fog(background ?? 0x070b16, camera.fogNear ?? 34, camera.fogFar ?? 90);

  const cam = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 0.1, 400);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  document.body.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0x9fd8ff, 0x223044, 1.15);
  const sun = new THREE.DirectionalLight(0xffffff, 1.35);
  sun.position.set(14, 22, 10);
  if (shadows) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); }
  scene.add(hemi, sun);

  input.init();

  const updaters = [];
  const clock = new THREE.Clock();
  let running = true;
  let paused = false;
  let elapsed = 0;
  let followTarget = null;

  const camState = { type: camera.type || 'third', distance: camera.distance ?? 14, height: camera.height ?? 10, lerp: camera.lerp ?? 4, fov };
  const offset = new THREE.Vector3(camera.offsetX ?? 0, camState.height, camState.distance);

  if (camera.position) cam.position.set(camera.position.x, camera.position.y, camera.position.z);
  else cam.position.copy(offset);
  cam.lookAt(0, 0, 0);

  addEventListener('resize', () => {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  function placeCamera(dt) {
    const target = followTarget ? followTarget.position : new THREE.Vector3(0, 0, 0);
    if (camState.type === 'orbit' || camState.type === 'top') {
      const a = elapsed * (camera.spin ?? 0.12);
      cam.position.set(target.x + Math.sin(a) * camState.distance, camState.height, target.z + Math.cos(a) * camState.distance);
      cam.lookAt(target.x, 0, target.z);
      return;
    }
    if (camState.type === 'fps') {
      cam.position.set(target.x, target.y + (camera.eye ?? 1.6), target.z);
      const look = followTarget && followTarget.userData.forward;
      cam.lookAt(target.x + (look ? look.x * 10 : 0), target.y + (camera.eye ?? 1.6), target.z + (look ? look.z * 10 : -10));
      return;
    }
    const want = new THREE.Vector3(target.x + offset.x, offset.y, target.z + offset.z);
    cam.position.lerp(want, Math.min(1, dt * camState.lerp));
    cam.lookAt(target.x, target.y * 0.35 + 0.6, target.z);
  }

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (paused) { renderer.render(scene, cam); return; }
    elapsed += dt;
    for (const fn of updaters) { try { fn(dt, elapsed); } catch (e) { console.error(e && e.message ? e.message : e); } }
    fx.update(dt);
    placeCamera(dt);
    input.endFrame();
    renderer.render(scene, cam);
  }
  frame();

  return {
    scene, camera: cam, renderer, sun, hemi,
    get time() { return elapsed; },
    onUpdate(fn) { updaters.push(fn); return fn; },
    follow(obj) { followTarget = obj; },
    cameraType(type) { camState.type = type; },
    cameraDistance(d) { camState.distance = d; offset.z = d; },
    cameraHeight(h) { camState.height = h; offset.y = h; },
    pause() { paused = true; },
    resume() { paused = false; clock.getDelta(); },
    get paused() { return paused; },
    stop() { running = false; }
  };
}

export { THREE };
export const kit = { math, save, input, sfx, textures, props, fx, physics, world, buildWorld, hud, overlay, start, touchControls, THREE };
export default kit;
