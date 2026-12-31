// app.js — واجهة الاستخدام / UI wiring
import { initLang, toggleLang, t, getLang } from './i18n.js';
import * as E from './engine.js';
import { PROVIDERS, getProvider, listModels, rankForRole, roleRef, parseRef } from './providers.js';
import { publishGame } from './github.js';
import { messagesProject, parseProject, validateProject, publishProject, updateProject, waitForBuild, loadTemplate } from './godot.js';
import { chat as providerChat } from './providers.js';
import * as AC from './account.js';
import { generateArt, imageCapability, injectArt, artFiles } from './art.js';

const $ = s => document.querySelector(s);
const el = {
  form: $('#form'), idea: $('#idea'), details: $('#details'),
  genre: $('#genre'), scope: $('#scope'), gameLang: $('#gameLang'),
  providerList: $('#providerList'), readyLine: $('#readyLine'),
  runBtn: $('#runBtn'), demoBtn: $('#demoBtn'), stopBtn: $('#stopBtn'),
  run: $('#run'), runTitle: $('#runTitle'), runTimer: $('#runTimer'), steps: $('#steps'),
  log: $('#log'), logToggle: $('#logToggle'),
  player: $('#player'), gameTitle: $('#gameTitle'), gameFrame: $('#gameFrame'),
  fsBtn: $('#fsBtn'), dlBtn: $('#dlBtn'), codeBtn: $('#codeBtn'), playHint: $('#playHint'),
  publish: $('#publish'), ghToken: $('#ghToken'), ghPublish: $('#ghPublish'), ghStatus: $('#ghStatus'),
  output: $('#output'), download: $('#download'), dlGame: $('#dlGame'), dlRepo: $('#dlRepo'), dlStatus: $('#dlStatus'),
  nextIdea: $('#nextIdea'), nextRound: $('#nextRound'), rounds: $('#rounds'),
  projectList: $('#projectList'), newBtn: $('#newBtn'),
  helpBtn: $('#helpBtn'), help: $('#help'), helpClose: $('#helpClose'),
  codeModal: $('#codeModal'), codeClose: $('#codeClose'), codeView: $('#codeView'),
  langBtn: $('#langBtn'),
  accBox: $('#account'), accSignedOut: $('#accSignedOut'), accSignedIn: $('#accSignedIn'),
  accEmail: $('#accEmail'), accPass: $('#accPass'), accIn: $('#accIn'), accUp: $('#accUp'),
  accOut: $('#accOut'), accSync: $('#accSync'), accWho: $('#accWho'), accStatus: $('#accStatus'),
  artToggle: $('#artToggle'), artHint: $('#artHint'),
  accGh: $('#accGh'), accGhState: $('#accGhState')
};

const GENRES = ['auto', 'action3d', 'topdown', 'shooter', 'platformer', 'puzzle', 'racing', 'strategy'];
const SCOPES = ['tiny', 'small', 'medium'];
const LANGS = ['ar', 'en', 'both'];
const OUTPUTS = ['windows', 'web'];
const MAX_REPAIRS = 2;

let conns = {};        // providerId -> { key, models, status, msg }
let roles = {};        // role -> "providerId::modelId"  (assigned automatically)
let current = null;
let abortCtl = null;
let timerInt = null;

// ------------------------------------------------------------------ boot

initLang();
fillSelect(el.genre, GENRES, 'genre.');
fillSelect(el.scope, SCOPES, 'scope.');
fillSelect(el.gameLang, LANGS, 'lang.');
el.gameLang.value = 'ar';
fillSelect(el.output, OUTPUTS, 'output.');
el.output.value = localStorage.getItem('aigs.output') || 'windows';
el.output.addEventListener('change', () => localStorage.setItem('aigs.output', el.output.value));

loadConnections();
renderProviders();
renderProjects();
applyLangExtras();
autoConnectSaved();

function fillSelect(node, values, prefix) {
  node.innerHTML = '';
  for (const v of values) {
    const o = document.createElement('option');
    o.value = v; o.textContent = t(prefix + v);
    node.appendChild(o);
  }
}

function applyLangExtras() {
  el.langBtn.textContent = getLang() === 'ar' ? 'EN' : 'ع';
  if (el.playHint) el.playHint.textContent = current ? t('player.hint') : '';
}

el.langBtn.addEventListener('click', () => {
  toggleLang();
  const g = el.genre.value, s = el.scope.value, l = el.gameLang.value;
  fillSelect(el.genre, GENRES, 'genre.');
  fillSelect(el.scope, SCOPES, 'scope.');
  fillSelect(el.gameLang, LANGS, 'lang.');
  el.genre.value = g; el.scope.value = s; el.gameLang.value = l;
  const o = el.output.value;
  fillSelect(el.output, OUTPUTS, 'output.');
  el.output.value = o;
  renderProviders();
  renderProjects();
  applyLangExtras();
});

// ------------------------------------------------------------------ keys: one field per provider

function loadConnections() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('aigs.conns') || '{}'); } catch {}
  for (const p of PROVIDERS) {
    conns[p.id] = { key: (saved[p.id] && saved[p.id].key) || '', models: [], status: 'idle', msg: '' };
  }
}

function saveConnections() {
  const out = {};
  for (const p of PROVIDERS) if (conns[p.id] && conns[p.id].key) out[p.id] = { key: conns[p.id].key };
  try { localStorage.setItem('aigs.conns', JSON.stringify(out)); } catch {}
}

function renderProviders() {
  el.providerList.innerHTML = '';
  for (const p of PROVIDERS) {
    const c = conns[p.id];
    const row = document.createElement('div');
    row.className = 'prov';

    const name = document.createElement('b');
    name.className = 'prov-name';
    name.textContent = p.name;
    row.appendChild(name);

    const keyIn = document.createElement('input');
    keyIn.type = 'password';
    keyIn.placeholder = t('prov.paste');
    keyIn.value = c.key || '';
    keyIn.autocomplete = 'off';
    keyIn.spellcheck = false;
    keyIn.dataset.provider = p.id;
    keyIn.addEventListener('input', () => {
      c.key = keyIn.value.trim();
      c.status = 'idle'; c.msg = '';
      saveConnections();
      setProvStatus(row, c);
      updateReadyLine();
      clearTimeout(c._t);
      if (c.key.length >= 12) c._t = setTimeout(() => connectProvider(p.id, row), 700);
    });
    keyIn.addEventListener('blur', () => {
      if (c.key.length >= 12 && c.status !== 'ok' && c.status !== 'load') connectProvider(p.id, row);
    });
    row.appendChild(keyIn);

    const st = document.createElement('span');
    st.className = 'prov-status';
    row.appendChild(st);

    if (p.keyUrl) {
      const a = document.createElement('a');
      a.className = 'small link prov-link';
      a.href = p.keyUrl; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = t('prov.getKey');
      row.appendChild(a);
    }

    el.providerList.appendChild(row);
    setProvStatus(row, c);
  }
  updateReadyLine();
}

function setProvStatus(row, c) {
  const st = row.querySelector('.prov-status');
  if (!st) return;
  st.className = 'prov-status ' + (c.status === 'ok' ? 'ok' : c.status === 'bad' ? 'bad' : '');
  if (c.status === 'ok') st.textContent = '✓ ' + c.models.length;
  else if (c.status === 'bad') st.textContent = c.msg;
  else if (c.status === 'load') st.textContent = '…';
  else st.textContent = '';
}

async function connectProvider(id, row) {
  const p = getProvider(id);
  const c = conns[id];
  if (!c.key) return;
  c.status = 'load';
  setProvStatus(row, c);
  try {
    const models = await listModels(p, c.key);
    if (!models.length) throw new Error(t('prov.none'));
    c.models = models;
    c.status = 'ok';
    c.msg = '';
    autoAssign();
  } catch (e) {
    c.status = 'bad';
    c.msg = shortError(e);
    c.models = [];
  } finally {
    setProvStatus(row, c);
    updateReadyLine();
  }
}

function shortError(e) {
  const m = String((e && e.message) || e);
  if (/401|403|invalid|unauthor/i.test(m)) return t('prov.badKey');
  if (/Failed to fetch|NetworkError/i.test(m)) return t('prov.network');
  return m.slice(0, 60);
}

function connectedProviders() {
  return PROVIDERS.filter(p => conns[p.id] && conns[p.id].models.length);
}

function autoConnectSaved() {
  for (const p of PROVIDERS) {
    const c = conns[p.id];
    if (!c.key) continue;
    const row = [...el.providerList.children].find(r => r.querySelector('.prov-name') && r.querySelector('.prov-name').textContent === p.name);
    if (row) connectProvider(p.id, row);
  }
}

// Roles are chosen by the app, not the visitor: rank every connected model for each role and
// give each role a different model when the pool is big enough.
function autoAssign() {
  const pool = [];
  for (const p of connectedProviders()) {
    for (const m of conns[p.id].models) {
      pool.push({ id: p.id + '::' + m.id, label: m.label, providerId: p.id, modelId: m.id });
    }
  }
  if (!pool.length) return;
  const used = new Set();
  for (const role of E.ROLES) {
    const ranked = rankForRole(role, pool);
    const pick = ranked.find(x => !used.has(x.id)) || ranked[0];
    if (pick) { roles[role] = roleRef(pick.providerId, pick.modelId); used.add(pick.id); }
  }
  updateReadyLine();
}

function updateReadyLine() {
  if (!el.readyLine) return;
  const ok = connectedProviders().length && E.ROLES.every(r => {
    const ref = parseRef(roles[r]);
    return ref.providerId && conns[ref.providerId] && conns[ref.providerId].key;
  });
  if (!connectedProviders().length) {
    el.readyLine.textContent = t('prov.connectFirst');
    el.readyLine.className = 'hint';
  } else if (ok) {
    const names = [...new Set(E.ROLES.map(r => getProvider(parseRef(roles[r]).providerId)).filter(Boolean).map(p => p.name))];
    el.readyLine.textContent = t('prov.ready') + ' — ' + names.join(' + ');
    el.readyLine.className = 'hint ok';
  } else {
    el.readyLine.textContent = t('prov.wait');
    el.readyLine.className = 'hint';
  }
  refreshArtHint();
}

// ------------------------------------------------------------------ run

el.form.addEventListener('submit', ev => { ev.preventDefault(); start(false); });
el.demoBtn.addEventListener('click', () => start(true));
el.stopBtn.addEventListener('click', () => { if (abortCtl) abortCtl.abort(); });

async function loadDemo() {
  const get = async p => {
    const r = await fetch(p, { cache: 'no-store' });
    if (!r.ok) throw new Error(p + ' HTTP ' + r.status);
    return r.text();
  };
  return {
    plan: await get('demo/plan.json'),
    design: await get('demo/design.md'),
    code: await get('demo/game-broken.html'),
    repair: await get('demo/game.html'),
    review: await get('demo/review.json')
  };
}

function roleKeys() {
  const keys = {};
  for (const p of connectedProviders()) keys[p.id] = conns[p.id].key;
  return keys;
}

// The GitHub token to publish with: the visitor's own, either pasted or from the one-click GitHub sign-in.
function ghTokenValue() {
  const typed = el.ghToken ? el.ghToken.value.trim() : '';
  return typed || AC.githubToken() || '';
}

// Image generation needs an image-capable key (Gemini or OpenAI) and the visitor's consent.
function artCapability() { return imageCapability(roleKeys()); }
function artOn() { return !!(el.artToggle && el.artToggle.checked && artCapability()); }
function refreshArtHint() {
  if (!el.artHint) return;
  const cap = artCapability();
  el.artHint.textContent = cap ? t('art.ready') : t('art.need');
  if (el.artToggle) el.artToggle.disabled = !cap;
  if (!cap && el.artToggle) el.artToggle.checked = false;
  if (cap && el.artToggle) el.artToggle.checked = true;
}

async function start(demoMode) {
  if (!demoMode && el.output.value === 'windows') return startDesktop();
  let idea = el.idea.value.trim();
  if (!idea && demoMode) idea = getLang() === 'ar' ? 'لعبة تجريبية' : 'Demo game';
  if (!idea) { flash(el.runTitle, t('msg.needIdea')); el.idea.focus(); return; }
  if (!demoMode) {
    if (!connectedProviders().length) { flash(el.runTitle, t('msg.needProvider')); return; }
    const missing = E.ROLES.filter(r => {
      const ref = parseRef(roles[r]);
      return !ref.providerId || !ref.model || !conns[ref.providerId] || !conns[ref.providerId].key;
    });
    if (missing.length) { flash(el.runTitle, t('prov.wait')); return; }
  }

  resetRunUI();
  el.run.hidden = false;
  el.player.hidden = true;
  el.runBtn.disabled = true;
  el.demoBtn.disabled = true;
  el.stopBtn.hidden = false;
  el.runTitle.textContent = demoMode ? t('form.demo') : t('run.title');
  el.runTitle.className = 'card-title';

  abortCtl = new AbortController();
  const started = Date.now();
  timerInt = setInterval(() => {
    el.runTimer.textContent = Math.round((Date.now() - started) / 1000) + ' ' + t('run.seconds');
  }, 500);

  let demo = null;
  if (demoMode) {
    addStep('demo', 'skip', t('msg.demoNote'));
    try { demo = await loadDemo(); }
    catch (e) { addStep('demo', 'fail', e.message); finishRun(); return; }
  }

  try {
    const result = await E.runPipeline({
      idea,
      details: el.details.value.trim(),
      genre: el.genre.value,
      scope: el.scope.value,
      gameLang: el.gameLang.value,
      roles: { planner: roles.planner, designer: roles.designer, coder: roles.coder, reviewer: roles.reviewer },
      keys: roleKeys(),
      maxRepairs: MAX_REPAIRS,
      signal: abortCtl.signal,
      demo,
      makeArt: (!demoMode && artOn()) ? async ({ idea: gi, design, plan, signal }) => generateArt({
        idea: gi, design, plan, cap: artCapability(), signal,
        onProgress: (key, status, detail) => handleEvent({ type: 'log', text: 'ART ' + key + ': ' + status + (detail ? ' · ' + detail : '') })
      }) : null,
      onEvent: handleEvent
    });
    showGame(result.html, result.title || idea, demoMode);
    saveProject({
      id: current.id,
      title: result.title || idea,
      idea,
      details: el.details.value.trim(),
      code: result.html,
      design: result.design,
      plan: result.plan,
      ts: Date.now()
    });
    el.runTitle.textContent = demoMode ? t('msg.demoDone') : t('msg.ready');
    el.runTitle.className = 'card-title ok';
  } catch (e) {
    const aborted = e && (e.name === 'AbortError' || /aborted/i.test(e.message || ''));
    el.runTitle.textContent = aborted ? t('msg.aborted') : t('msg.failed') + ' — ' + (e.message || e);
    el.runTitle.className = 'card-title bad';
    appendLog('\n[ERROR] ' + (e.message || e));
    addStep('failed', 'fail', (e.message || String(e)).slice(0, 220));
  } finally {
    finishRun();
  }
}

function finishRun() {
  clearInterval(timerInt);
  el.runBtn.disabled = false;
  el.demoBtn.disabled = false;
  el.stopBtn.hidden = true;
  abortCtl = null;
}

function resetRunUI() {
  el.steps.innerHTML = '';
  stepEls.clear();
  el.log.textContent = '';
  el.runTimer.textContent = '0 ' + t('run.seconds');
  el.runTitle.className = 'card-title';
  current = { id: 'p' + Date.now().toString(36), code: '', title: '' };
}

const stepEls = new Map();
function addStep(id, status, detail) {
  let li = stepEls.get(id);
  if (!li) {
    li = document.createElement('li');
    li.innerHTML = '<span class="dot"></span><span class="label"></span><span class="meta"></span><span class="sub"></span>';
    li.querySelector('.label').textContent = t('stage.' + id);
    el.steps.appendChild(li);
    stepEls.set(id, li);
  }
  li.dataset.status = status;
  li.querySelector('.meta').textContent = detail || '';
  return li;
}

function handleEvent(e) {
  if (e.type === 'stage') {
    addStep(e.id, e.status, e.detail || '');
  } else if (e.type === 'progress') {
    const li = stepEls.get(e.label);
    if (li && li.dataset.status === 'run') li.querySelector('.meta').textContent = e.chars + ' ' + t('run.tokens');
  } else if (e.type === 'log') {
    appendLog(e.text);
  } else if (e.type === 'code') {
    if (current) current.code = e.html;
  }
}

function appendLog(text) {
  el.log.textContent += (el.log.textContent ? '\n' : '') + text;
  el.log.scrollTop = el.log.scrollHeight;
}

el.logToggle.addEventListener('click', () => { el.log.hidden = !el.log.hidden; });

function flash(node, msg) {
  const prev = node.textContent;
  node.textContent = msg;
  node.className = 'card-title bad';
  setTimeout(() => { node.textContent = prev; node.className = 'card-title'; }, 3000);
}

// ------------------------------------------------------------------ player + publish to GitHub

function showGame(code, title, demoMode) {
  if (!current) current = { id: 'p' + Date.now().toString(36) };
  current.code = code;
  current.title = title;
  el.gameTitle.textContent = title;
  const token = 'p' + Math.random().toString(36).slice(2, 9);
  el.gameFrame.srcdoc = E.injectHarness(code, token);
  el.player.hidden = false;
  el.publish.hidden = false;
  el.ghStatus.textContent = '';
  el.player.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.playHint.textContent = demoMode ? t('msg.demoDone') : t('player.hint');
}

const savedGh = localStorage.getItem('aigs.ghtoken');
if (savedGh) el.ghToken.value = savedGh;
el.ghToken.addEventListener('input', () => {
  const v = el.ghToken.value.trim();
  if (v) localStorage.setItem('aigs.ghtoken', v); else localStorage.removeItem('aigs.ghtoken');
});

el.ghPublish.addEventListener('click', async () => {
  const tok = ghTokenValue();
  if (!tok) { el.ghStatus.textContent = t('pub.needToken'); el.ghStatus.className = 'hint bad'; el.ghToken.focus(); return; }
  if (!current || !current.code) return;
  el.ghPublish.disabled = true;
  el.ghStatus.className = 'hint';
  el.ghStatus.textContent = t('pub.working');
  try {
    const r = await publishGame({
      token: tok,
      title: current.title || 'My game',
      html: current.code,
      onStep: s => { el.ghStatus.textContent = t('pub.step.' + s); }
    });
    el.ghStatus.className = 'hint ok';
    el.ghStatus.textContent = '';
    const a = document.createElement('a');
    a.href = r.repoUrl; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.repoUrl;
    const b = document.createElement('a');
    b.href = r.liveUrl; b.target = '_blank'; b.rel = 'noopener'; b.textContent = r.liveUrl;
    el.ghStatus.append(document.createTextNode(t('pub.done') + ' '), a, document.createTextNode(' · '), b,
      document.createTextNode(r.pagesEnabled ? ' (' + t('pub.pages') + ')' : ''));
  } catch (e) {
    el.ghStatus.className = 'hint bad';
    el.ghStatus.textContent = t('pub.fail') + ' ' + String(e.message || e).slice(0, 160);
  } finally {
    el.ghPublish.disabled = false;
  }
});

el.fsBtn.addEventListener('click', () => {
  const box = document.querySelector('.frame-wrap');
  if (document.fullscreenElement) document.exitFullscreen();
  else if (box.requestFullscreen) box.requestFullscreen();
});

el.dlBtn.addEventListener('click', () => {
  if (!current || !current.code) return;
  const name = (current.title || 'game').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'game';
  const blob = new Blob([current.code], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name + '.html';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});

el.codeBtn.addEventListener('click', () => {
  if (!current || !current.code) return;
  el.codeView.textContent = current.code;
  el.codeModal.hidden = false;
});

el.codeClose.addEventListener('click', () => { el.codeModal.hidden = true; });
el.codeModal.addEventListener('click', e => { if (e.target === el.codeModal) el.codeModal.hidden = true; });
el.helpBtn.addEventListener('click', () => { el.help.hidden = false; });
el.helpClose.addEventListener('click', () => { el.help.hidden = true; });
el.help.addEventListener('click', e => { if (e.target === el.help) el.help.hidden = true; });

// ------------------------------------------------------------------ projects

function readProjects() {
  try { return JSON.parse(localStorage.getItem('aigs.projects') || '[]'); } catch { return []; }
}
function writeProjects(list) {
  try { localStorage.setItem('aigs.projects', JSON.stringify(list.slice(0, 40))); } catch (e) { console.warn('storage full', e); }
}
function saveProject(p) {
  const list = readProjects().filter(x => x.id !== p.id);
  list.unshift({ ...p, updated_at: new Date().toISOString() });
  writeProjects(list);
  renderProjects();
  cloudSave();
}
function renderProjects() {
  const list = readProjects();
  el.projectList.innerHTML = '';
  if (!list.length) {
    const li = document.createElement('li');
    li.className = 'hint';
    li.textContent = getLang() === 'ar' ? 'مفيش مشاريع لسه' : 'No projects yet';
    el.projectList.appendChild(li);
    return;
  }
  for (const p of list) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pitem' + (current && current.id === p.id ? ' active' : '');
    b.textContent = p.title || p.idea || '—';
    b.title = p.title || p.idea || '';
    b.addEventListener('click', () => {
      current = { id: p.id, code: p.code, title: p.title };
      el.idea.value = p.idea || '';
      el.details.value = p.details || '';
      showGame(p.code, p.title || p.idea || 'game', false);
      renderProjects();
    });
    const d = document.createElement('button');
    d.type = 'button'; d.className = 'del'; d.textContent = '×'; d.title = 'delete';
    d.addEventListener('click', () => {
      writeProjects(readProjects().filter(x => x.id !== p.id));
      if (AC.configured() && AC.currentUser()) AC.deleteProject(p.id).catch(() => {});
      renderProjects();
    });
    li.append(b, d);
    el.projectList.appendChild(li);
  }
}
if (el.artToggle) el.artToggle.addEventListener('change', refreshArtHint);

el.newBtn.addEventListener('click', () => {
  el.idea.value = ''; el.details.value = '';
  el.player.hidden = true; el.run.hidden = true;
  current = null;
  renderProjects();
  el.idea.focus();
});

// ------------------------------------------------------------------ desktop pipeline (Godot -> GitHub Actions -> Windows build)

let lastProject = null;

function labelFor(role) {
  const ref = parseRef(roles[role]);
  const p = getProvider(ref.providerId);
  return p ? p.name + ' · ' + ref.model : 'not connected';
}

async function askRole(role, messages, maxTokens, label) {
  const ref = parseRef(roles[role]);
  const p = getProvider(ref.providerId);
  if (!p) throw new Error('No provider for ' + role);
  handleEvent({ type: 'progress', label, chars: 0 });
  return providerChat(p, {
    key: conns[ref.providerId].key,
    model: ref.model,
    messages,
    maxTokens,
    signal: abortCtl.signal,
    onProgress: chars => handleEvent({ type: 'progress', label, chars })
  });
}

async function loadGodotRef() {
  const base = new URL('engine/godot/', document.baseURI).href;
  const [proj, gd] = await Promise.all([
    fetch(base + 'project.godot').then(r => r.text()).catch(() => ''),
    fetch(base + 'scripts/main.gd').then(r => r.text()).catch(() => '')
  ]);
  return 'project.godot:\n' + proj + '\n\nscripts/main.gd (starter, structure only):\n' + gd;
}

async function loadWorkflow() {
  const res = await fetch(new URL('engine/godot/workflow-export.yml', document.baseURI));
  if (!res.ok) throw new Error('Export workflow missing');
  return res.text();
}

async function buildProject({ idea, details, genre, gameLang, plan, design, ref, fix, base, isTemplate, art = [] }) {
  const ask = fix && fix.length ? idea + '\n\nFix these problems before anything else: ' + fix.join(' | ') : idea;
  const messages = messagesProject({ idea: ask, details, genre, gameLang, plan, design, apiDoc: ref, base, isTemplate, art });
  const res = await askRole('coder', messages, 12000, 'project');
  return parseProject(res.text);
}

// Rounds: every build of a project is kept, so a bad round can be rolled back.
function readRounds(id) {
  try { return JSON.parse(localStorage.getItem('aigs.rounds.' + id) || '[]'); } catch { return []; }
}
function pushRound(id, round) {
  const list = readRounds(id);
  list.unshift(round);
  try { localStorage.setItem('aigs.rounds.' + id, JSON.stringify(list.slice(0, 8))); } catch {}
  renderRounds(id);
  cloudSave();
}
function renderRounds(id) {
  if (!el.rounds) return;
  const list = id ? readRounds(id) : [];
  el.rounds.innerHTML = '';
  if (!list.length) return;
  const title = document.createElement('div');
  title.className = 'hint';
  title.textContent = t('rounds.title');
  el.rounds.appendChild(title);
  list.forEach((r, i) => {
    const row = document.createElement('div');
    row.className = 'row wrap round-row';
    const label = document.createElement('span');
    label.className = 'hint';
    label.textContent = '#' + (list.length - i) + ' · ' + new Date(r.ts).toLocaleTimeString() + ' · ' + (r.idea || '').slice(0, 40);
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'ghost small';
    back.textContent = t('rounds.restore');
    back.addEventListener('click', () => restoreRound(r));
    row.append(label, back);
    el.rounds.appendChild(row);
  });
}

async function restoreRound(round) {
  if (!round || !round.files || !lastProject) return;
  const token = ghTokenValue();
  if (!token) { el.dlStatus.textContent = t('pub.needToken'); return; }
  el.dlStatus.textContent = t('rounds.working');
  try {
    await updateProject({ token, owner: lastProject.owner, repo: lastProject.repo, files: round.files, message: 'Restore round ' + (round.n || '') });
    lastProject.files = round.files;
    el.dlStatus.textContent = t('rounds.restored');
  } catch (e) {
    el.dlStatus.textContent = t('rounds.fail') + ' ' + String(e.message || e).slice(0, 120);
  }
}

async function startDesktop(baseProject = null) {
  const changeText = baseProject ? (el.nextIdea.value.trim() || '') : el.idea.value.trim();
  const idea = baseProject ? (changeText || 'make it better') : el.idea.value.trim();
  if (!idea) { flash(el.runTitle, t('msg.needIdea')); el.idea.focus(); return; }
  if (!connectedProviders().length) { flash(el.runTitle, t('msg.needProvider')); return; }
  const missing = E.ROLES.filter(r => {
    const ref = parseRef(roles[r]);
    return !ref.providerId || !ref.model || !conns[ref.providerId] || !conns[ref.providerId].key;
  });
  if (missing.length) { flash(el.runTitle, t('prov.wait')); return; }

  resetRunUI();
  el.run.hidden = false;
  el.player.hidden = true;
  el.download.hidden = true;
  el.dlGame.hidden = true;
  el.dlRepo.hidden = true;
  el.dlStatus.textContent = '';
  el.runBtn.disabled = true;
  el.demoBtn.disabled = true;
  el.stopBtn.hidden = false;
  el.runTitle.textContent = t('run.title');
  el.runTitle.className = 'card-title';

  abortCtl = new AbortController();
  const started = Date.now();
  timerInt = setInterval(() => { el.runTimer.textContent = Math.round((Date.now() - started) / 1000) + ' ' + t('run.seconds'); }, 500);

  const token = ghTokenValue();
  const details = baseProject ? '' : el.details.value.trim();
  const genre = el.genre.value;
  const gameLang = el.gameLang.value;

  try {
    if (!token) throw new Error(t('pub.needToken'));

    let plan = { title: baseProject ? baseProject.title : idea };
    let design = '';
    let ref = '';

    if (!baseProject) {
      addStep('plan', 'run', labelFor('planner'));
      const planRes = await askRole('planner', E.messagesPlan({ idea, details, genre, scope: el.scope.value, gameLang }), 2200, 'plan');
      try { plan = E.extractJSON(planRes.text); } catch { plan = { title: idea }; }
      addStep('plan', 'done', plan.title || idea);
      appendLog('PLAN\n' + JSON.stringify(plan, null, 2).slice(0, 3000));

      addStep('design', 'run', labelFor('designer'));
      const designRes = await askRole('designer', E.messagesDesign({ plan, idea, gameLang }), 2600, 'design');
      design = designRes.text.trim();
      addStep('design', 'done', design.length + ' chars');
    }

    let artFilesMap = {};
    let artKeys = [];
    if (!baseProject && artOn()) {
      addStep('art', 'run', '');
      try {
        const made = await generateArt({
          idea, design, plan, cap: artCapability(), signal: abortCtl.signal,
          onProgress: (key, status, detail) => appendLog('ART ' + key + ': ' + status + (detail ? ' · ' + detail : ''))
        });
        artFilesMap = artFiles(made.art);
        artKeys = Object.keys(made.art);
        addStep('art', artKeys.length ? 'done' : 'skip', artKeys.length ? artKeys.length + ' images' : t('art.none'));
        if (made.failed && made.failed.length) appendLog('ART failed: ' + made.failed.join(' | '));
      } catch (e) {
        addStep('art', 'skip', String(e.message || e).slice(0, 120));
      }
    }

    addStep('project', 'run', labelFor('coder'));
    ref = await loadGodotRef();
    let starter = null;
    if (!baseProject) {
      starter = await loadTemplate(genre, JSON.stringify(plan)).catch(() => null);
      if (starter) appendLog('TEMPLATE: ' + starter.id);
    }
    let project = await buildProject({
      idea, details, genre, gameLang, plan, design, ref,
      base: baseProject ? baseProject.files : (starter ? starter.files : null),
      isTemplate: !baseProject && !!starter,
      art: artKeys
    });
    if (Object.keys(artFilesMap).length) project.files = { ...project.files, ...artFilesMap };
    addStep('project', 'done', (project.files['scripts/main.gd'] || '').split('\n').length + ' lines of GDScript');

    addStep('check', 'run', '');
    let check = validateProject(project.files);
    for (let round = 0; round < 2 && !check.ok; round++) {
      addStep('check', 'fail', check.errors[0].slice(0, 130));
      addStep('repair', 'run', 'round ' + (round + 1));
      project = await buildProject({ idea, details, genre, gameLang, plan, design, ref, fix: check.errors, base: project.files });
      check = validateProject(project.files);
      addStep('repair', 'done', check.ok ? 'fixed' : 'still failing');
    }
    if (!check.ok) throw new Error(check.errors.join(' · '));
    addStep('check', 'done', 'ok');

    const workflow = await loadWorkflow();
    let owner, repo, repoUrl;

    if (baseProject) {
      addStep('publish', 'run', '');
      owner = baseProject.owner;
      repo = baseProject.repo;
      repoUrl = baseProject.repoUrl;
      await updateProject({ token, owner, repo, files: project.files, message: 'Round: ' + idea.slice(0, 60) });
      addStep('publish', 'done', 'pushed');
    } else {
      addStep('publish', 'run', '');
      const pub = await publishProject({ token, title: project.title, files: project.files, workflow, onStep: () => {} });
      owner = pub.owner; repo = pub.repo; repoUrl = pub.repoUrl;
      addStep('publish', 'done', repoUrl);
    }
    el.dlRepo.href = repoUrl;
    el.dlRepo.hidden = false;

    addStep('build', 'run', t('msg.building'));
    let build = await waitForBuild({
      token, owner, repo,
      onStep: (kind, status) => addStep('build', 'run', status || '')
    });

    if (!build.ok && !build.pending) {
      addStep('build', 'fail', (build.detail || 'failed').slice(0, 150));
      addStep('repair', 'run', 'build fix');
      const fixed = await buildProject({ idea, details, genre, gameLang, plan, design, ref, fix: [build.detail || 'the build failed'], base: project.files });
      const check2 = validateProject(fixed.files);
      if (check2.ok) {
        await updateProject({ token, owner, repo, files: fixed.files, message: 'Fix the build' });
        project = fixed;
        addStep('repair', 'done', 'pushed a fix');
        build = await waitForBuild({ token, owner, repo, onStep: (kind, status) => addStep('build', 'run', status || '') });
      } else {
        addStep('repair', 'fail', check2.errors[0].slice(0, 120));
      }
    }

    if (!build.ok) throw new Error(build.detail || (build.pending ? 'still building' : 'the build failed'));

    addStep('build', 'done', build.assetName || 'release ready');
    addStep('ready', 'done', '');
    lastProject = { owner, repo, repoUrl, files: project.files, title: project.title };
    pushRound(current.id, {
      n: readRounds(current.id).length + 1,
      ts: Date.now(),
      idea: baseProject ? idea : project.title,
      files: project.files,
      build: build.downloadUrl
    });
    el.dlGame.href = build.downloadUrl;
    el.dlGame.hidden = false;
    el.dlStatus.textContent = t('msg.readyDl') + ' · ' + (build.sizeMB || '?') + ' MB';
    el.download.hidden = false;
    el.player.hidden = true;
    el.runTitle.textContent = t('msg.readyDl');
    el.runTitle.className = 'card-title ok';
    saveProject({
      id: current.id, title: project.title, idea, details,
      code: '', design, plan, ts: Date.now(), repo: repoUrl
    });
  } catch (e) {
    const aborted = e && (e.name === 'AbortError' || /aborted/i.test(e.message || ''));
    el.runTitle.textContent = aborted ? t('msg.aborted') : t('msg.failed') + ' — ' + (e.message || e);
    el.runTitle.className = 'card-title bad';
    appendLog('\n[ERROR] ' + (e.message || e));
    addStep('failed', 'fail', (e.message || String(e)).slice(0, 220));
  } finally {
    finishRun();
  }
}

el.nextRound.addEventListener('click', () => {
  if (!lastProject) { el.dlStatus.textContent = t('msg.needIdea'); return; }
  startDesktop(lastProject);
});

// ------------------------------------------------------------------ accounts + cloud sync

function setAccStatus(msg) { if (el.accStatus) el.accStatus.textContent = msg || ''; }

function renderAccount() {
  if (!el.accBox) return;
  if (!AC.configured()) { el.accBox.hidden = true; return; }
  el.accBox.hidden = false;
  const u = AC.currentUser();
  el.accSignedOut.hidden = !!u;
  el.accSignedIn.hidden = !u;
  if (el.accGh) el.accGh.hidden = false;
  if (u) el.accWho.textContent = t('acc.signedIn') + ': ' + u.email;
  if (el.accGhState) {
    const gh = !!AC.githubToken();
    el.accGhState.textContent = gh ? t('acc.ghOn') : t('acc.ghOff');
    el.accGhState.className = 'hint' + (gh ? ' ok' : '');
  }
}

function currentProjectPayload() {
  if (!current) return null;
  const base = readProjects().find(x => x.id === current.id) || { id: current.id, code: current.code, title: current.title };
  return { ...base, rounds: readRounds(current.id) };
}

async function cloudSave() {
  if (!AC.configured() || !AC.currentUser()) return;
  const payload = currentProjectPayload();
  if (!payload) return;
  try { await AC.saveProject(payload); setAccStatus(t('acc.saved')); }
  catch (e) { setAccStatus(t('acc.err') + ' ' + (e.message || e)); }
}

async function cloudPull() {
  if (!AC.configured() || !AC.currentUser()) return;
  setAccStatus(t('acc.syncing'));
  try {
    const rows = await AC.listProjects();
    const byId = new Map(readProjects().map(p => [p.id, p]));
    for (const r of rows) {
      const { rounds, updated_at, ...proj } = r;
      if (rounds && rounds.length) {
        try { localStorage.setItem('aigs.rounds.' + r.id, JSON.stringify(rounds.slice(0, 8))); } catch {}
      }
      const prev = byId.get(r.id);
      const newer = !prev || !prev.updated_at || !updated_at || updated_at >= prev.updated_at;
      if (newer) byId.set(r.id, { ...(prev || {}), ...proj, updated_at });
    }
    writeProjects([...byId.values()]);
    renderProjects();
    setAccStatus(t('acc.pulled') + ' ' + rows.length);
  } catch (e) { setAccStatus(t('acc.err') + ' ' + (e.message || e)); }
}

if (el.accGh) el.accGh.addEventListener('click', () => {
  if (!AC.configured()) return;
  setAccStatus(t('acc.syncing'));
  AC.signInWithGitHub(location.origin + location.pathname);
});

if (el.accIn) el.accIn.addEventListener('click', async () => {
  const email = (el.accEmail.value || '').trim(), pass = el.accPass.value || '';
  if (!email || !pass) { setAccStatus(t('acc.need')); return; }
  setAccStatus(t('acc.syncing'));
  try {
    await AC.signIn(email, pass);
    el.accPass.value = '';
    renderAccount();
    await cloudPull();
  } catch (e) {
    const m = (e.status === 400 || /invalid/i.test(e.message || '')) ? t('acc.wrong') : (t('acc.err') + ' ' + (e.message || e));
    setAccStatus(m);
  }
});

if (el.accUp) el.accUp.addEventListener('click', async () => {
  const email = (el.accEmail.value || '').trim(), pass = el.accPass.value || '';
  if (!email || !pass) { setAccStatus(t('acc.need')); return; }
  setAccStatus(t('acc.syncing'));
  try {
    const r = await AC.signUp(email, pass);
    el.accPass.value = '';
    renderAccount();
    if (r.signedIn) await cloudPull(); else setAccStatus(t('acc.confirm'));
  } catch (e) { setAccStatus(t('acc.err') + ' ' + (e.message || e)); }
});

if (el.accOut) el.accOut.addEventListener('click', async () => {
  await AC.signOut(); renderAccount(); setAccStatus(t('acc.local'));
});

if (el.accSync) el.accSync.addEventListener('click', () => cloudPull());

(async function initAccount() {
  if (!AC.configured()) { renderAccount(); return; }
  try {
    const fromGitHub = await AC.captureOAuthRedirect();
    if (fromGitHub) setAccStatus(t('acc.ghOn'));
  } catch (e) { setAccStatus(t('acc.ghFail') + ' ' + (e.message || e)); }
  if (!AC.currentSession()) { renderAccount(); return; }
  await AC.refresh().catch(() => {});
  renderAccount();
  if (AC.currentUser()) cloudPull();
})();
