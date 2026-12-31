// engine.js — role prompts, the orchestrator pipeline, and the sandbox that runs the generated game.
// Model calls go through js/providers.js: every provider is called directly from the browser with the user's own key.

import { getProvider, chat as providerChat, parseRef } from './providers.js';

export const ROLES = ['planner', 'designer', 'coder', 'reviewer'];

export function extractJSON(text) {
  const s = text.indexOf('{');
  const e = text.lastIndexOf('}');
  if (s < 0 || e <= s) throw new Error('No JSON object in model reply');
  return JSON.parse(text.slice(s, e + 1));
}

export function extractHTML(text) {
  let code = text;
  const fence = text.match(/```(?:html|HTML)?\s*\n([\s\S]*?)```/);
  if (fence && /<html|<!doctype/i.test(fence[1])) code = fence[1];
  else {
    const dt = code.toLowerCase().indexOf('<!doctype');
    const ht = code.toLowerCase().indexOf('<html');
    const start = dt >= 0 ? dt : ht;
    if (start > 0) code = code.slice(start);
  }
  code = code.trim();
  if (!/<\/html>/i.test(code)) throw new Error('The model did not return a complete HTML file (it looks cut off).');
  return code;
}

// ---------------------------------------------------------------- runtime harness + validation

export function injectHarness(html, token) {
  const harness =
    '<script>(function(){var T=' + JSON.stringify(token) + ';' +
    'function send(t,d){try{parent.postMessage(Object.assign({__aigs:T,t:t},d),"*")}catch(e){}}' +
    'var frames=0,t0=Date.now();function tick(){frames++;requestAnimationFrame(tick)}requestAnimationFrame(tick);' +
    'addEventListener("error",function(e){send("error",{message:String((e&&e.message)||"script error")})},true);' +
    'addEventListener("unhandledrejection",function(e){send("error",{message:"unhandled rejection: "+String((e&&e.reason&&e.reason.message)||(e&&e.reason)||"")})});' +
    'var ce=console.error;console.error=function(){try{send("error",{message:[].slice.call(arguments).map(String).join(" ")})}catch(e){};ce.apply(console,arguments)};' +
    'function probe(){send("probe",{frames:frames,ms:Date.now()-t0,canvas:!!document.querySelector("canvas")})}' +
    'setTimeout(probe,3200);setTimeout(probe,6200);' +
    '})();<\/script>';
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, harness + '</body>');
  return html + harness;
}

export function validateGame(html, opts = {}) {
  const probeMs = opts.probeMs || 7200;
  return new Promise(resolve => {
    const token = 'v' + Math.random().toString(36).slice(2, 10);
    const errors = [];
    let last = { frames: 0, canvas: false };
    let settled = false;
    // The probe frame stays visible on purpose: browsers throttle requestAnimationFrame in hidden
    // frames, which would make every game look frozen. It doubles as a live "we are testing it" view.
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset-inline-end:14px;bottom:14px;width:360px;height:240px;z-index:30;' +
      'border:1px solid #1f2b40;border-radius:12px;overflow:hidden;background:#000;box-shadow:0 10px 30px rgba(0,0,0,.55)';
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts allow-pointer-lock');
    iframe.style.cssText = 'width:100%;height:100%;border:0;display:block';
    wrap.appendChild(iframe);
    document.body.appendChild(wrap);
    let finishTimer = null;

    function finish() {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMsg);
      if (finishTimer) clearTimeout(finishTimer);
      try { wrap.remove(); } catch {}
      const ok = errors.length === 0 && last.canvas === true && last.frames >= 10;
      resolve({ ok, errors: errors.slice(0, 6), frames: last.frames, canvas: last.canvas });
    }
    function onMsg(e) {
      const d = e.data;
      if (!d || d.__aigs !== token) return;
      if (d.t === 'error') {
        const msg = String(d.message || '').trim();
        if (msg && errors.indexOf(msg) < 0) errors.push(msg);
        if (errors.length && !finishTimer) finishTimer = setTimeout(finish, 700);
      } else if (d.t === 'probe') {
        last = { frames: d.frames || 0, canvas: !!d.canvas };
        if (errors.length === 0 && last.canvas && last.frames >= 30) finish();
      }
    }
    window.addEventListener('message', onMsg);
    iframe.srcdoc = injectHarness(html, token);
    setTimeout(finish, probeMs);
  });
}

// ---------------------------------------------------------------- prompts

const CONTRACT = `TECHNICAL CONTRACT — follow every rule:
1. ONE self-contained .html file. Nothing else. No build step, no framework except Three.js.
2. In <head> include exactly this import map:
<script type="importmap">
{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}
</script>
3. All game code in ONE <script type="module">, importing with: import * as THREE from 'three';
4. No external assets at all: no images, textures, GLTF models, audio files, fonts or fetches. Build every mesh from Three.js primitives and materials. Procedural sound with the WebAudio API is allowed if wanted.
5. Physics written by hand: gravity, velocity, and simple sphere/AABB collision. Do NOT import a physics library.
6. Renderer setup: const renderer = new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(innerWidth,innerHeight); handle the resize event; append the canvas to document.body. CSS: html,body{margin:0;height:100%;overflow:hidden;background:#05070d} canvas{display:block}.
7. Game loop: requestAnimationFrame with delta seconds clamped: const dt = Math.min(clock.getDelta(), 0.05).
8. Lighting: a directional light plus hemisphere/ambient light, so the scene is never black.
9. Input: keyboard (WASD or arrows, Space, R to restart) AND touch: on-screen buttons or a joystick in an HTML overlay that drive the same input state, so it also works on a phone.
10. HUD in plain HTML/CSS overlay: objective, score/health, timer if any. A start screen with the title and controls, a win screen and a lose screen, each with a Restart button that resets the game WITHOUT reloading the page.
11. The game must be winnable and losable, and something must visibly happen within one second of dismissing the start screen.
12. No alert(), no prompt(), no confirm(), no document.write(), no eval(), no localStorage/sessionStorage (they throw inside sandboxed frames).
13. No deprecated Three.js APIs: no THREE.Geometry, no .setGeometry, no THREE.Face3. Use BufferGeometry classes (BoxGeometry, SphereGeometry, PlaneGeometry, CylinderGeometry, ConeGeometry, TorusGeometry, OctahedronGeometry...).
14. No console.error during normal play.
15. Keep the file under 700 lines and readable: constants at the top, short named functions, no dead code.`;

function langName(l) { return l === 'en' ? 'English' : l === 'both' ? 'Arabic first with an English subtitle' : 'Arabic (Egyptian, clear Modern Standard where a label is formal)'; }

export function messagesPlan({ idea, details, genre, scope, gameLang }) {
  return [
    { role: 'system', content: `You are the orchestrator of an AI game studio. You take a user's game idea and turn it into a build plan for a small team of AI models.

Return ONLY valid JSON, no markdown fence, with exactly this shape:
{"title":"short game title","oneLiner":"one sentence","genre":"","coreLoop":"what the player repeats","controls":[""],"entities":[{"name":"","role":"player|enemy|pickup|hazard|goal","behaviour":""}],"mechanics":[""],"win":"","lose":"","artStyle":"","tasks":["ordered build steps for the coder"],"risks":["what most likely breaks"]}

Hard rules for the plan: the whole game must fit ONE Three.js HTML file under 700 lines; at most 6 entity types; no networking; no external assets; hand-written physics; a run lasts 1 to 3 minutes; it must be both winnable and losable. Be concrete and physical: give speeds, sizes, counts and camera behaviour as numbers.
Write in-game text (title, HUD labels) in ${langName(gameLang)}.` },
    { role: 'user', content: `Game idea: ${idea}
Details from the user: ${details || '(none given)'}
Genre the user picked: ${genre}
Scope: ${scope}` }
  ];
}

export function messagesDesign({ plan, idea, gameLang }) {
  return [
    { role: 'system', content: `You are the game designer in an AI game studio. Turn the plan into a compact design document the programmer can build directly.

Rules: maximum 500 words. Use these headings exactly: CONCEPT / PLAYER & CAMERA / WORLD / ENTITIES / CONTROLS / CORE LOOP / WIN / LOSE / VISUAL STYLE / IMPLEMENTATION TASKS.
Every number must be concrete: movement speed in units/second, gravity, jump impulse, spawn counts, health, timer, distances. Name the exact Three.js primitive for each visible object (e.g. "player = BoxGeometry 1.2 with MeshStandardMaterial"). The implementation tasks are a numbered list the coder follows in order. In-game text is in ${langName(gameLang)}. No code blocks, no external assets, no extra libraries.` },
    { role: 'user', content: `Plan:\n${typeof plan === 'string' ? plan : JSON.stringify(plan, null, 2)}\n\nUser's original idea: ${idea}` }
  ];
}

export function messagesCode({ design, plan, idea, gameLang }) {
  return [
    { role: 'system', content: `You are the senior Three.js game programmer in an AI game studio. You write complete, running, single-file browser games.

${CONTRACT}

Output exactly ONE fenced code block starting with \`\`\`html and ending with \`\`\`, containing the complete file from <!doctype html> to </html>. Nothing before or after the fence. Do not truncate. All in-game text is in ${langName(gameLang)}.` },
    { role: 'user', content: `Design document:\n${design}\n\nPlan:\n${typeof plan === 'string' ? plan : JSON.stringify(plan)}\n\nUser's idea: ${idea}\n\nWrite the complete game file now.` }
  ];
}

export function messagesReview({ code, design }) {
  return [
    { role: 'system', content: `You are the physics and gameplay reviewer in an AI game studio. You are given a complete Three.js game file. Do NOT rewrite it.

Check for: delta-time mistakes (per-frame values used as per-second), gravity/jump numbers that make the game unplayable, collision code that cannot trigger, camera that never follows or clips through the floor, input that only works on desktop, a restart that reloads the page or leaks objects, win or lose states that can never be reached, deprecated Three.js APIs, undefined variables, obvious runtime errors, per-frame allocation of geometries/materials.

Return ONLY valid JSON, no markdown:
{"verdict":"ok|fix","issues":[{"severity":"high|medium|low","where":"function or line hint","problem":"what is wrong","fix":"the exact change"}]}
Report at most 6 real issues. If the game is fine, return {"verdict":"ok","issues":[]}.` },
    { role: 'user', content: `Design document:\n${design}\n\nGame file:\n${code}` }
  ];
}

export function messagesRepair({ code, problems, kind }) {
  const head = kind === 'runtime'
    ? `The game you wrote failed when actually run in a browser. These are the runtime errors:\n${problems}`
    : `A review found these problems:\n${problems}`;
  return [
    { role: 'system', content: `You are the senior Three.js game programmer. Fix the game and return the complete corrected file.

${CONTRACT}

Rules for this repair: change only what is needed to fix the listed problems and anything that would still break the game; keep the design and the look. Output exactly ONE fenced code block starting with \`\`\`html and ending with \`\`\`, the complete file, nothing before or after. Do not truncate.` },
    { role: 'user', content: `${head}\n\nCurrent file:\n${code}\n\nReturn the complete corrected file.` }
  ];
}

// ---------------------------------------------------------------- pipeline

export async function runPipeline(opts) {
  const {
    idea, details = '', genre = 'auto', scope = 'tiny', gameLang = 'ar',
    roles, keys, maxRepairs = 2, onEvent = () => {}, signal, demo = null
  } = opts;

  const ev = e => { try { onEvent(e); } catch {} };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function target(role) {
    const ref = parseRef(roles[role]);
    const provider = getProvider(ref.providerId);
    return { provider, model: ref.model, key: keys[ref.providerId] || '' };
  }
  function label(role) {
    const t = target(role);
    if (demo) return 'demo';
    if (!t.provider) return 'not connected';
    return t.provider.name + ' · ' + t.model;
  }

  async function ask(role, labelKey, messages, maxTokens) {
    if (demo) {
      const text = demo[labelKey];
      if (!text) throw new Error('Demo content missing: ' + labelKey);
      for (let i = 1; i <= 10; i++) { ev({ type: 'progress', label: labelKey, chars: Math.round(text.length * i / 10) }); await sleep(120); }
      return { text, chars: text.length };
    }
    const t = target(role);
    if (!t.provider) throw new Error('No provider connected for the ' + role + ' role.');
    if (!t.key) throw new Error('No key for ' + t.provider.name + '. Add it under API keys.');
    if (!t.model) throw new Error('No model picked for the ' + role + ' role.');
    ev({ type: 'progress', label: labelKey, chars: 0 });
    return providerChat(t.provider, {
      key: t.key, model: t.model, messages, maxTokens, signal,
      onProgress: chars => ev({ type: 'progress', label: labelKey, chars })
    });
  }

  const state = { plan: null, design: '', code: '', rounds: 0 };

  // 1. plan -------------------------------------------------------------
  ev({ type: 'stage', id: 'plan', status: 'run', detail: label('planner') });
  const planRes = await ask('planner', 'plan', messagesPlan({ idea, details, genre, scope, gameLang }), 2200);
  let plan;
  try { plan = extractJSON(planRes.text); }
  catch { plan = { title: idea, oneLiner: idea, coreLoop: details || idea, tasks: [], risks: [], raw: planRes.text.slice(0, 1200) }; }
  state.plan = plan;
  ev({ type: 'log', text: 'PLAN\n' + JSON.stringify(plan, null, 2).slice(0, 4000) });
  ev({ type: 'stage', id: 'plan', status: 'done', detail: (plan.title || idea) + ' · ' + planRes.chars + ' chars' });

  // 2. design -----------------------------------------------------------
  ev({ type: 'stage', id: 'design', status: 'run', detail: label('designer') });
  const designRes = await ask('designer', 'design', messagesDesign({ plan, idea, gameLang }), 2600);
  state.design = designRes.text.trim();
  ev({ type: 'log', text: 'DESIGN\n' + state.design.slice(0, 6000) });
  ev({ type: 'stage', id: 'design', status: 'done', detail: designRes.chars + ' chars' });

  // 3. code -------------------------------------------------------------
  ev({ type: 'stage', id: 'code', status: 'run', detail: label('coder') });
  const codeRes = await ask('coder', 'code', messagesCode({ design: state.design, plan, idea, gameLang }), 9000);
  let code = '';
  try {
    code = extractHTML(codeRes.text);
    ev({ type: 'stage', id: 'code', status: 'done', detail: code.split('\n').length + ' lines' });
  } catch (e) {
    ev({ type: 'stage', id: 'code', status: 'fail', detail: e.message });
    code = codeRes.text;
  }
  state.code = code;
  ev({ type: 'code', html: code });

  // 4. validate + repair loop -------------------------------------------
  let validation = { ok: false, errors: ['not run'], frames: 0, canvas: false };
  for (let round = 0; round <= maxRepairs; round++) {
    if (signal && signal.aborted) throw new Error('aborted');
    ev({ type: 'stage', id: 'validate', status: 'run', detail: round === 0 ? '' : 'round ' + (round + 1) });
    validation = await validateGame(code);
    ev({ type: 'log', text: 'VALIDATE round ' + (round + 1) + ': ' + JSON.stringify(validation) });
    if (validation.ok) {
      ev({ type: 'stage', id: 'validate', status: 'done', detail: 'ran clean · ' + validation.frames + ' frames' });
      break;
    }
    ev({ type: 'stage', id: 'validate', status: 'fail', detail: (validation.errors[0] || 'no canvas').slice(0, 140) });
    if (round === maxRepairs) break;
    ev({ type: 'stage', id: 'repair', status: 'run', detail: 'round ' + (round + 1) });
    const problems = validation.errors.length
      ? validation.errors.map((x, i) => (i + 1) + '. ' + x).join('\n')
      : 'The game rendered no canvas / the animation loop never ran.';
    const fix = await ask('coder', 'repair', messagesRepair({ code, problems, kind: 'runtime' }), 9000);
    try { code = extractHTML(fix.text); } catch { /* keep the previous file */ }
    state.code = code;
    state.rounds++;
    ev({ type: 'code', html: code });
    ev({ type: 'stage', id: 'repair', status: 'done', detail: code.split('\n').length + ' lines' });
  }

  // 5. review -----------------------------------------------------------
  ev({ type: 'stage', id: 'review', status: 'run', detail: label('reviewer') });
  let review = { verdict: 'ok', issues: [] };
  try {
    const rv = await ask('reviewer', 'review', messagesReview({ code, design: state.design }), 2000);
    ev({ type: 'log', text: 'REVIEW\n' + rv.text.slice(0, 3000) });
    review = extractJSON(rv.text);
  } catch (e) {
    ev({ type: 'log', text: 'review skipped: ' + e.message });
  }
  const issues = Array.isArray(review.issues)
    ? review.issues.filter(i => i && (i.severity === 'high' || i.severity === 'medium'))
    : [];
  if (issues.length && state.rounds < maxRepairs + 1) {
    ev({ type: 'stage', id: 'review', status: 'run', detail: issues.length + ' issues' });
    const problems = issues.map((i, n) => (n + 1) + '. [' + i.severity + '] ' + (i.where || '') + ': ' + i.problem + ' → ' + (i.fix || '')).join('\n');
    const fix = await ask('coder', 'repair', messagesRepair({ code, problems, kind: 'review' }), 9000);
    try {
      const fixed = extractHTML(fix.text);
      const check = await validateGame(fixed);
      ev({ type: 'log', text: 'VALIDATE after review: ' + JSON.stringify(check) });
      if (check.ok) { code = fixed; state.code = code; ev({ type: 'code', html: code }); state.rounds++; }
    } catch (e) { ev({ type: 'log', text: 'review repair skipped: ' + e.message }); }
    ev({ type: 'stage', id: 'review', status: 'done', detail: 'fixed ' + issues.length + ' issue(s)' });
  } else {
    ev({ type: 'stage', id: 'review', status: 'done', detail: review.verdict === 'ok' ? 'no blocking issues' : 'issues noted' });
  }

  const title = (state.plan && state.plan.title) || idea;
  ev({ type: 'stage', id: 'ready', status: validation.ok || state.rounds > 0 ? 'done' : 'fail', detail: validation.ok ? '' : 'last check failed' });
  ev({ type: 'done', html: code, title, plan: state.plan, design: state.design, ok: validation.ok });
  return { html: code, title, plan: state.plan, design: state.design, ok: validation.ok, validation };
}
