// app.js — واجهة الاستخدام / UI wiring
import { initLang, toggleLang, t, getLang } from './i18n.js';
import * as E from './engine.js';
import { PROVIDERS, getProvider, listModels, rankForRole, roleRef, parseRef } from './providers.js';
import { publishGame } from './github.js';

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
  projectList: $('#projectList'), newBtn: $('#newBtn'),
  helpBtn: $('#helpBtn'), help: $('#help'), helpClose: $('#helpClose'),
  codeModal: $('#codeModal'), codeClose: $('#codeClose'), codeView: $('#codeView'),
  langBtn: $('#langBtn')
};

const GENRES = ['auto', 'action3d', 'topdown', 'shooter', 'platformer', 'puzzle', 'racing', 'strategy'];
const SCOPES = ['tiny', 'small', 'medium'];
const LANGS = ['ar', 'en', 'both'];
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

async function start(demoMode) {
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
  const tok = el.ghToken.value.trim();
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
  list.unshift(p);
  writeProjects(list);
  renderProjects();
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
      renderProjects();
    });
    li.append(b, d);
    el.projectList.appendChild(li);
  }
}
el.newBtn.addEventListener('click', () => {
  el.idea.value = ''; el.details.value = '';
  el.player.hidden = true; el.run.hidden = true;
  current = null;
  renderProjects();
  el.idea.focus();
});
