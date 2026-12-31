// engine.js — role prompts, the orchestrator pipeline, and the sandbox that runs the generated game.
// Model calls go through js/providers.js: every provider is called directly from the browser with the user's own key.

import { getProvider, chat as providerChat, parseRef } from './providers.js';
import { artNote, injectArt } from './art.js';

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
  // The harness counts animation frames, collects errors, then presses the game's own start button
  // and keeps watching, so a crash on "play" is caught and not just the idle start screen.
  const harness =
    '<script>(function(){var T=' + JSON.stringify(token) + ';' +
    'function send(t,d){try{parent.postMessage(Object.assign({__aigs:T,t:t},d),"*")}catch(e){}}' +
    'var frames=0,t0=Date.now();function tick(){frames++;requestAnimationFrame(tick)}requestAnimationFrame(tick);' +
    'addEventListener("error",function(e){send("error",{message:String((e&&e.message)||"script error")})},true);' +
    'addEventListener("unhandledrejection",function(e){send("error",{message:"unhandled rejection: "+String((e&&e.reason&&e.reason.message)||(e&&e.reason)||"")})});' +
    'var ce=console.error;console.error=function(){try{send("error",{message:[].slice.call(arguments).map(String).join(" ")})}catch(e){};ce.apply(console,arguments)};' +
    'function probe(){send("probe",{frames:frames,ms:Date.now()-t0,canvas:!!document.querySelector("canvas")})}' +
    'var tries=0,clicked=false;' +
    'var iv=setInterval(function(){if(clicked||++tries>18){clearInterval(iv);return}' +
    'var bs=[].slice.call(document.querySelectorAll("button")).filter(function(b){var r=b.getBoundingClientRect();return r.width>24&&r.height>14});' +
    'if(!bs.length)return;var pick=null;for(var i=bs.length-1;i>=0;i--){if(/ابدأ|العب|start|play|begin/i.test(bs[i].textContent||"")){pick=bs[i];break}}' +
    'if(!pick)pick=bs[bs.length-1];' +
    'try{pick.click();clicked=true;send("started",{label:String(pick.textContent||"").slice(0,20)});clearInterval(iv)}catch(e){send("error",{message:"start click failed: "+(e&&e.message)})}' +
    '},450);' +
    'setTimeout(probe,3200);setTimeout(probe,7600);' +
    '})();<\/script>';
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, harness + '</body>');
  return html + harness;
}

export function validateGame(html, opts = {}) {
  const probeMs = opts.probeMs || 8400;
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
1. ONE self-contained .html file. Keep the existing <head> and its import map exactly as it is (three + gamekit).
2. All game code stays in the single <script type="module"> that already does: import * as GK from 'gamekit';
3. Use gamekit for the renderer, the loop, input, camera, physics, effects, sound, HUD and overlays. Do NOT build your own renderer, clock or requestAnimationFrame loop, and do NOT import any other library.
4. No external assets at all: no images, models, audio files or fonts. Build everything from GK.props, GK.textures, GK.sfx and GK.fx.
5. In-game text (title, HUD, buttons) is in __LANG__.
6. The game opens with a GK.overlay start screen, shows a GK.hud, and has reachable win and lose screens, each with a restart that does not reload the page.
7. Keep the file under about 700 lines and readable: constants at the top, short named functions, no dead code.
8. No alert(), prompt(), confirm(), document.write(), eval(), and no localStorage/sessionStorage (use GK.save).
9. No deprecated Three.js APIs: no THREE.Geometry, no .setGeometry, no THREE.Face3.
10. No console.error during normal play.`;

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

export function messagesCode({ design, plan, idea, gameLang, apiDoc, template, templateName, art = [] }) {
  return [
    { role: 'system', content: `You are the senior game programmer in an AI game studio. You are given a WORKING game that already runs on the gamekit engine, and a design document. Your job is to turn that working game into the user's game, keeping it running.

${CONTRACT.replace('__LANG__', langName(gameLang))}
${art && art.length ? '\nEXCEPTION to rule 4: the host page may provide generated images (see GENERATED ART below). Those are the only images you may use.\n' + artNote(art, 'web') : ''}

ENGINE REFERENCE (this is the whole engine; use it, do not reinvent it):
${apiDoc}

Rules for this rewrite: keep the template's overall shape (start overlay, playing flag, update loop, win and lose screens, restart) and change the content to match the design. Add the entities, rules and visuals the design asks for. If the design needs something the engine does not have, build it from the engine pieces (props, physics, fx, sfx) rather than adding a library.

Output exactly ONE fenced code block starting with \`\`\`html and ending with \`\`\`, containing the complete file from <!doctype html> to </html>. Nothing before or after the fence. Do not truncate.` },
    { role: 'user', content: `Design document:\n${design}\n\nPlan:\n${typeof plan === 'string' ? plan : JSON.stringify(plan)}\n\nUser's idea: ${idea}\n\nThe working template (${templateName}) that you are rewriting:\n\n${template}\n\nReturn the complete rewritten game file now.` }
  ];
}

export function messagesExtend({ code, design, idea }) {
  return [
    { role: 'system', content: `You are the senior game programmer. The game below already runs cleanly. Add ONE more layer of depth that the design and the user's idea ask for: an extra mechanic, an extra enemy or obstacle type, a progression step (waves, levels, upgrades), or a visual/audio polish pass. Keep everything that works working.

${CONTRACT.replace('__LANG__', 'the language already used in the file')}

Return the complete file in ONE fenced \`\`\`html block, nothing before or after.` },
    { role: 'user', content: `Design document:\n${design}\n\nUser's idea: ${idea}\n\nCurrent working game:\n${code}\n\nReturn the complete improved file.` }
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

Rules for this repair: change only what is needed to fix the listed problems and anything that would still break the game; keep the design, the look, and the gamekit imports exactly as they are. Output exactly ONE fenced code block starting with \`\`\`html and ending with \`\`\`, the complete file, nothing before or after. Do not truncate.` },
    { role: 'user', content: `${head}\n\nCurrent file:\n${code}\n\nReturn the complete corrected file.` }
  ];
}

// ---------------------------------------------------------------- engine kit + templates

let kitCache = null;

async function loadKit() {
  if (kitCache) return kitCache;
  const base = new URL('engine/', document.baseURI).href;
  const [api, index] = await Promise.all([
    fetch(base + 'API.md').then(r => (r.ok ? r.text() : '')).catch(() => ''),
    fetch(base + 'templates/index.json').then(r => r.json()).catch(() => ({ templates: [] }))
  ]);
  kitCache = { api, templates: index.templates || [] };
  return kitCache;
}

function pickTemplate(kit, genre, plan) {
  const byGenre = {
    platformer: 'platformer', action3d: 'platformer', shooter: 'shooter', topdown: 'shooter',
    puzzle: 'puzzle', racing: 'racing', strategy: 'strategy'
  };
  let id = byGenre[genre] || null;
  if (!id) {
    const text = (JSON.stringify(plan || {}) + ' ' + String((plan && plan.genre) || '')).toLowerCase();
    if (/strateg|rts|base|units|defen|استراتيج|قاعدة/.test(text)) id = 'strategy';
    else if (/rac|lap|drive|car|سباق|عربية/.test(text)) id = 'racing';
    else if (/puzzle|logic|match|لغز|ألغاز/.test(text)) id = 'puzzle';
    else if (/shoot|shot|gun|bullet|دفاع|تصويب|صاروخ/.test(text)) id = 'shooter';
    else id = 'platformer';
  }
  return kit.templates.find(t => t.id === id) || kit.templates[0] || { id: 'platformer', name: 'platformer', file: 'platformer.html' };
}

// ---------------------------------------------------------------- pipeline

export async function runPipeline(opts) {
  const {
    idea, details = '', genre = 'auto', scope = 'tiny', gameLang = 'ar',
    roles, keys, maxRepairs = 2, onEvent = () => {}, signal, demo = null, makeArt = null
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

  // 2b. art (optional, only when the visitor has an image-capable key)
  let art = {};
  if (makeArt) {
    ev({ type: 'stage', id: 'art', status: 'run', detail: '' });
    try {
      const made = await makeArt({ idea, design: state.design, plan: state.plan, signal });
      art = (made && made.art) || {};
      const keys = Object.keys(art);
      const failed = (made && made.failed) || [];
      ev({ type: 'log', text: 'ART: ' + (keys.length ? keys.join(', ') : 'none') + (failed.length ? ' · failed: ' + failed.join(' | ') : '') });
      ev({ type: 'stage', id: 'art', status: keys.length ? 'done' : 'skip', detail: keys.length ? keys.length + ' images' : 'skipped' });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      ev({ type: 'stage', id: 'art', status: 'skip', detail: String(e.message || e).slice(0, 120) });
    }
  }

  // 3. code -------------------------------------------------------------
  ev({ type: 'stage', id: 'code', status: 'run', detail: label('coder') });
  let apiDoc = '', templateSource = '', tpl = { id: 'platformer', name: 'platformer', file: 'platformer.html' };
  if (!demo) {
    try {
      const kit = await loadKit();
      tpl = pickTemplate(kit, genre, state.plan);
      apiDoc = kit.api;
      const res = await fetch(new URL('engine/templates/' + tpl.file, document.baseURI));
      if (res.ok) templateSource = await res.text();
      ev({ type: 'log', text: 'TEMPLATE: ' + tpl.id + ' (' + templateSource.length + ' chars)' });
    } catch (e) {
      ev({ type: 'log', text: 'template load failed: ' + e.message });
    }
  }
  const codeRes = await ask('coder', 'code', messagesCode({
    design: state.design, plan, idea, gameLang, apiDoc, template: templateSource, templateName: tpl.name,
    art: Object.keys(art)
  }), 12000);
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

  // 6. one extra depth pass for bigger games (validated like everything else)
  if (!demo && scope === 'medium' && validation.ok) {
    ev({ type: 'stage', id: 'extend', status: 'run', detail: label('coder') });
    try {
      const ext = await ask('coder', 'extend', messagesExtend({ code, design: state.design, idea }), 9000);
      const next = extractHTML(ext.text);
      const check = await validateGame(next);
      ev({ type: 'log', text: 'VALIDATE extend: ' + JSON.stringify(check) });
      if (check.ok) {
        code = next; state.code = code; validation = check; state.rounds++;
        ev({ type: 'code', html: code });
        ev({ type: 'stage', id: 'extend', status: 'done', detail: '+1 layer · ' + code.split('\n').length + ' lines' });
      } else {
        ev({ type: 'stage', id: 'extend', status: 'fail', detail: (check.errors[0] || 'did not run').slice(0, 120) });
      }
    } catch (e) {
      ev({ type: 'stage', id: 'extend', status: 'fail', detail: String(e.message || e).slice(0, 120) });
    }
  }

  if (Object.keys(art).length) {
    code = injectArt(code, art);
    state.code = code;
    ev({ type: 'log', text: 'ART injected: ' + Object.keys(art).join(', ') });
  }

  const title = (state.plan && state.plan.title) || idea;
  ev({ type: 'stage', id: 'ready', status: validation.ok || state.rounds > 0 ? 'done' : 'fail', detail: validation.ok ? '' : 'last check failed' });
  ev({ type: 'done', html: code, title, plan: state.plan, design: state.design, ok: validation.ok });
  return { html: code, title, plan: state.plan, design: state.design, ok: validation.ok, validation };
}
