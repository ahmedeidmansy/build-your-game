// godot.js — the desktop pipeline: a real Godot 4 project on the visitor's GitHub,
// exported to a Windows build by GitHub Actions, downloadable from a release.
// No server, no paid service: the visitor's own token, their own public repo, free Actions minutes.

import { whoami } from './github.js';

import { artNote } from './art.js';

const API = 'https://api.github.com';

function headers(token) {
  return { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
}

async function gh(token, path, opts = {}) {
  const res = await fetch(API + path, { ...opts, headers: { ...headers(token), ...(opts.headers || {}) } });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text.slice(0, 200) }; }
  if (!res.ok) {
    const err = new Error((body && (body.message || body.error)) || ('HTTP ' + res.status));
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

const GENRE_TEMPLATE = {
  platformer: 'platformer', action3d: 'platformer', shooter: 'shooter', topdown: 'shooter',
  puzzle: 'puzzle', racing: 'racing', strategy: 'strategy'
};

/** Load one of the five working Godot starter projects, ready to be rewritten for the idea. */
export async function loadTemplate(genre, planText = '') {
  let id = GENRE_TEMPLATE[genre];
  if (!id) {
    const t = (planText || '').toLowerCase();
    if (/strateg|rts|base|wave|استراتيج|قاعدة/.test(t)) id = 'strategy';
    else if (/rac|lap|drive|car|سباق/.test(t)) id = 'racing';
    else if (/puzzle|logic|match|لغز|ألغاز/.test(t)) id = 'puzzle';
    else if (/shoot|gun|bullet|دفاع|تصويب/.test(t)) id = 'shooter';
    else id = 'platformer';
  }
  const base = new URL('engine/godot/templates/' + id + '/', document.baseURI);
  const files = {};
  for (const path of ['project.godot', 'export_presets.cfg', 'scenes/main.tscn', 'scripts/kit.gd', 'scripts/main.gd']) {
    const res = await fetch(base + path).catch(() => null);
    if (res && res.ok) files[path] = await res.text();
  }
  return { id, files };
}

export const REQUIRED = ['project.godot', 'export_presets.cfg', 'scenes/main.tscn', 'scripts/main.gd'];

// ---------------------------------------------------------------- prompts

export function messagesProject({ idea, details, genre, gameLang, plan, design, apiDoc, base, isTemplate, art = [] }) {
  const system = `You are the lead developer of a small game studio. You build a REAL Godot 4.3 desktop game: a project of plain text files that GitHub Actions compiles into a Windows .exe. You are not writing a web game and not writing HTML.

Return ONLY valid JSON, no markdown fence, exactly this shape:
{"title":"short game title","files":{"project.godot":"...","export_presets.cfg":"...","scenes/main.tscn":"...","scripts/main.gd":"..."},"notes":"one line about what you built"}

HARD RULES (a violation means the build fails and you get it back to fix):
1. project.godot, export_presets.cfg, scenes/main.tscn and scripts/main.gd are ALWAYS present and complete. You may add more files under scripts/ or scenes/, and you must list every file you add.
2. Keep project.godot's [application] run/main_scene pointing at res://scenes/main.tscn, and keep the existing [gui] theme/custom_font line (the Arabic font).
3. Keep export_presets.cfg exactly as given: preset name "Windows Desktop", platform "Windows Desktop", export_path "exports/Game.exe", binary_format/embed_pck=true. Do not rename the preset.
4. Godot 4.3 syntax only: GDScript 4 (func _ready() -> void:, @onready, await, Callable). No Godot 3 syntax, no "onready var" without @, no "yield".
5. Use TABS for indentation in every .gd file, never spaces, and never mix them.
6. Build the world in code (BoxMesh, SphereMesh, PlaneMesh, StandardMaterial3D, DirectionalLight3D, Camera3D, Label, Button). No external images, models, sounds or fonts, nothing to download, no import files — except the generated art files listed under GENERATED ART, which are already in the project and are the only images you may load.
7. Every scene file you write must reference only scripts you actually provide: [ext_resource type="Script" path="res://scripts/xxx.gd" id="..."]. Keep the main scene rooted at a Node3D with main.gd attached.
8. The game must open with a start screen (CanvasLayer + Label + Button), show a HUD, and have a reachable win state and lose state, each restarting without reloading.
9. Input: keyboard (WASD/arrows/Space/Esc) and it must not depend on a mouse. Arabic in-game text in ${gameLang === 'en' ? 'English' : 'Arabic'}.
10. No placeholder comments like TODO, no empty functions, no "pass" bodies, no console spam. Keep the project under ~900 lines of GDScript in total.
11. Everything must be playable: concrete speeds, real numbers, no pseudo-code.` + (art && art.length ? '\n\n' + artNote(art, 'godot') : '');

  const user = base && isTemplate
    ? `This is a WORKING Godot starter project. Rewrite it into the user's game: keep the same file layout (project.godot, export_presets.cfg, scenes/main.tscn, scripts/kit.gd, scripts/main.gd), keep every helper you still need, and replace the game itself.

Starter project as JSON:
${JSON.stringify(base)}

The user's game idea: ${idea}
${details ? 'Extra detail: ' + details : ''}

Design document:
${design}

Return the COMPLETE new project JSON (every file, full contents), same shape.`
    : base
    ? `The project already exists and builds. Here is the current version as JSON:
${JSON.stringify(base)}

The user now wants this change: ${idea}
${details ? 'Extra detail: ' + details : ''}

Apply the change and return the COMPLETE new project JSON (every file, full contents), same shape.`
    : `Game idea: ${idea}
Details from the user: ${details || '(none)'}
Genre: ${genre}
Design document:
${design}

Plan:
${typeof plan === 'string' ? plan : JSON.stringify(plan)}

Reference for what the Godot project looks like (structure only, do not copy the game):
${apiDoc}

Build the game now and return the project JSON.`;

  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}

// ---------------------------------------------------------------- parsing + static checks

export function parseProject(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The model did not return a project JSON object.');
  const obj = JSON.parse(text.slice(start, end + 1));
  const files = obj.files && typeof obj.files === 'object' ? obj.files : null;
  if (!files) throw new Error('The project JSON has no files object.');
  const clean = {};
  for (const [path, content] of Object.entries(files)) {
    if (typeof content !== 'string') continue;
    const p = path.replace(/^\.?\//, '').trim();
    if (!p || p.includes('..')) continue;
    clean[p] = content;
  }
  return { title: obj.title || 'My game', files: clean, notes: obj.notes || '' };
}

function balance(source) {
  const pairs = { '(': ')', '[': ']', '{': '}' };
  const stack = [];
  let inStr = false, quote = '', inComment = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];
    if (inComment) { if (ch === '\n') inComment = false; continue; }
    if (inStr) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) inStr = false;
      continue;
    }
    if (ch === '#') { inComment = true; continue; }
    if (ch === '"' || ch === "'") { inStr = true; quote = ch; continue; }
    if (pairs[ch]) stack.push(pairs[ch]);
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (stack.pop() !== ch) return false;
    }
  }
  return stack.length === 0;
}

export function validateProject(files) {
  const errors = [];
  for (const f of REQUIRED) if (!files[f]) errors.push('Missing required file: ' + f);

  const project = files['project.godot'] || '';
  const mainScene = (project.match(/run\/main_scene="([^"]+)"/) || [])[1];
  if (!mainScene) errors.push('project.godot has no run/main_scene');
  else {
    const rel = mainScene.replace('res://', '');
    if (!files[rel]) errors.push('project.godot points at ' + rel + ' but that file is missing');
  }
  if (!/config_version=5/.test(project)) errors.push('project.godot is not a Godot 4 project (config_version=5 missing)');

  const preset = files['export_presets.cfg'] || '';
  if (!/name="Windows Desktop"/.test(preset)) errors.push('export_presets.cfg lost the "Windows Desktop" preset');
  if (!/embed_pck=true/.test(preset)) errors.push('export_presets.cfg must keep binary_format/embed_pck=true');

  for (const [path, content] of Object.entries(files)) {
    if (!path.endsWith('.gd')) continue;
    if (/\byield\s*\(/.test(content)) errors.push(path + ': Godot 3 yield() is not valid in Godot 4');
    if (/^onready\s+var/m.test(content)) errors.push(path + ': use @onready var in Godot 4');
    if (/extends\s+KinematicBody/.test(content)) errors.push(path + ': KinematicBody is Godot 3, use CharacterBody3D');
    if (!balance(content)) errors.push(path + ': brackets or quotes are not balanced');
    const lines = content.split('\n');
    let tabs = 0, spaces = 0;
    for (const line of lines) {
      if (/^\t+/.test(line)) tabs++;
      else if (/^ +\S/.test(line)) spaces++;
    }
    if (tabs && spaces) errors.push(path + ': mixes tabs and spaces for indentation');
    if (/\bTODO\b|\bpass\s*$/m.test(content) && content.split('\n').length < 40) errors.push(path + ': looks unfinished (TODO or empty pass)');
  }

  for (const [path, content] of Object.entries(files)) {
    if (!path.endsWith('.tscn')) continue;
    const refs = [...content.matchAll(/path="res:\/\/([^"]+)"/g)].map(m => m[1]);
    for (const ref of refs) {
      if (!files[ref]) errors.push(path + ' references res://' + ref + ' which is not in the project');
    }
  }

  const totalGd = Object.entries(files).filter(([p]) => p.endsWith('.gd')).reduce((n, [, c]) => n + c.split('\n').length, 0);
  if (totalGd > 1400) errors.push('GDScript is too long for one build (' + totalGd + ' lines); tighten it');

  return { ok: errors.length === 0, errors: errors.slice(0, 8) };
}

// ---------------------------------------------------------------- publish + build

function slugify(title) {
  const ascii = String(title || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').trim().replace(/\s+/g, '-').slice(0, 32).replace(/^-|-$/g, '');
  return (ascii || 'my-game') + '-' + Math.random().toString(36).slice(2, 6);
}

function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function toB64(content) {
  if (content && typeof content === 'object' && content.b64) return content.b64;
  return b64(String(content));
}

async function putFile(token, owner, repo, path, content, message) {
  const url = `/repos/${owner}/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
  try {
    return await gh(token, url, { method: 'PUT', body: JSON.stringify({ message, content: toB64(content) }) });
  } catch (e) {
    if (e.status !== 422) throw e;
    // the file already exists: update it with its sha
    const existing = await gh(token, url).catch(() => null);
    if (!existing || !existing.sha) throw e;
    return gh(token, url, { method: 'PUT', body: JSON.stringify({ message, content: toB64(content), sha: existing.sha }) });
  }
}

// Push an updated version of an existing project (one more build round on the same repo).
export async function updateProject({ token, owner, repo, files, message = 'Improve the game' }) {
  for (const [path, content] of Object.entries(files)) await putFile(token, owner, repo, path, content, message);
  return { owner, repo };
}

export async function publishProject({ token, title, files, workflow, onStep = () => {} }) {
  const me = await whoami(token);
  const owner = me.login;
  const name = slugify(title);

  onStep('repo');
  let repo;
  try {
    repo = await gh(token, '/user/repos', {
      method: 'POST',
      body: JSON.stringify({
        name,
        description: (title || 'A game') + ' — a Godot desktop game built with Build Your Game',
        private: false, auto_init: false, has_issues: true, has_wiki: false
      })
    });
  } catch (e) {
    if (e.status === 422) throw new Error('A repository called ' + name + ' already exists on your account.');
    throw e;
  }

  onStep('files');
  const all = { ...files, '.github/workflows/export.yml': workflow };
  const order = Object.keys(all).sort((a, b) => (a === 'project.godot' ? -1 : b === 'project.godot' ? 1 : 0));
  let first = true;
  for (const path of order) {
    await putFile(token, owner, name, path, all[path], first ? 'Add the Godot project' : 'Add ' + path);
    first = false;
  }

  return { owner, repo: name, repoUrl: `https://github.com/${owner}/${name}` };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function waitForBuild({ token, owner, repo, onStep = () => {}, timeoutMs = 900000 }) {
  const started = Date.now();
  let run = null;
  while (Date.now() - started < timeoutMs) {
    const data = await gh(token, `/repos/${owner}/${repo}/actions/runs?per_page=1`).catch(() => null);
    run = data && data.workflow_runs && data.workflow_runs[0];
    if (run) {
      onStep('build', run.status);
      if (run.status === 'completed') break;
    }
    await sleep(8000);
  }
  if (!run || run.status !== 'completed') return { ok: false, pending: true, runUrl: run && run.html_url };

  if (run.conclusion !== 'success') {
    let detail = 'The GitHub Actions build failed (' + run.conclusion + ').';
    try {
      const jobs = await gh(token, `/repos/${owner}/${repo}/actions/runs/${run.id}/jobs`);
      const bad = (jobs.jobs || []).find(j => j.conclusion === 'failure') || (jobs.jobs || [])[0];
      if (bad) {
        const step = (bad.steps || []).find(s => s.conclusion === 'failure');
        detail += ' Failing step: ' + (step ? step.name : bad.name) + '.';
      }
    } catch {}
    try {
      const statuses = await gh(token, `/repos/${owner}/${repo}/commits/${run.head_sha}/statuses`);
      const s = (statuses || []).find(x => x.context === 'build-your-game' && x.description);
      if (s) detail += ' Error: ' + s.description;
    } catch {}
    return { ok: false, runUrl: run.html_url, detail };
  }

  onStep('release');
  for (let i = 0; i < 12; i++) {
    const releases = await gh(token, `/repos/${owner}/${repo}/releases`).catch(() => []);
    const rel = (releases || [])[0];
    const asset = rel && (rel.assets || [])[0];
    if (asset) {
      return {
        ok: true,
        runUrl: run.html_url,
        releaseUrl: rel.html_url,
        downloadUrl: asset.browser_download_url,
        assetName: asset.name,
        sizeMB: (asset.size / 1048576).toFixed(1)
      };
    }
    await sleep(5000);
  }
  return { ok: false, runUrl: run.html_url, detail: 'The build finished but no downloadable file appeared.' };
}
