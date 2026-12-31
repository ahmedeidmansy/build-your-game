// app.js — واجهة الاستخدام / UI wiring
import { initLang, toggleLang, t, getLang } from './i18n.js';
import * as E from './engine.js';
import { PROVIDERS, getProvider, listModels, rankForRole, roleRef, parseRef } from './providers.js';

const $ = s => document.querySelector(s);
const el = {
  form: $('#form'), idea: $('#idea'), details: $('#details'),
  genre: $('#genre'), scope: $('#scope'), gameLang: $('#gameLang'),
  modelGrid: $('#modelGrid'), refreshModels: $('#refreshModels'), maxRepairs: $('#maxRepairs'),
  providerList: $('#providerList'),
  runBtn: $('#runBtn'), demoBtn: $('#demoBtn'), stopBtn: $('#stopBtn'),
  run: $('#run'), runTitle: $('#runTitle'), runTimer: $('#runTimer'), steps: $('#steps'),
  log: $('#log'), logToggle: $('#logToggle'),
  player: $('#player'), gameTitle: $('#gameTitle'), gameFrame: $('#gameFrame'),
  fsBtn: $('#fsBtn'), dlBtn: $('#dlBtn'), codeBtn: $('#codeBtn'), playHint: $('#playHint'),
  projectList: $('#projectList'), newBtn: $('#newBtn'),
  helpBtn: $('#helpBtn'), help: $('#help'), helpClose: $('#helpClose'),
  codeModal: $('#codeModal'), codeClose: $('#codeClose'), codeView: $('#codeView'),
  langBtn: $('#langBtn')
};

const GENRES = ['auto', 'action3d', 'topdown', 'shooter', 'racing', 'platformer', 'puzzle'];
const SCOPES = ['tiny', 'small', 'medium'];
const LANGS = ['ar', 'en', 'both'];

let conns = {};        // providerId -> { key, base, models: [{id,label}], status, msg }
let roles = {};        // role -> "providerId::modelId"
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
renderModelGrid();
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
  renderModelGrid();
  renderProjects();
  applyLangExtras();
});

// ------------------------------------------------------------------ connections (BYOK, per provider)

function loadConnections() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('aigs.conns') || '{}'); } catch {}
  for (const p of PROVIDERS) {
    const s = saved[p.id] || {};
    conns[p.id] = { key: s.key || '', base: s.base || p.base, models: [], status: 'idle', msg: '' };
  }
  try { roles = JSON.parse(localStorage.getItem('aigs.roles') || '{}'); } catch { roles = {}; }
}

function saveConnections() {
  const out = {};
  for (const p of PROVIDERS) {
    const c = conns[p.id];
    if (c && (c.key || (p.id === 'custom' && c.base))) out[p.id] = { key: c.key, base: c.base };
  }
  localStorage.setItem('aigs.conns', JSON.stringify(out));
  localStorage.setItem('aigs.roles', JSON.stringify(roles));
}

function renderProviders() {
  el.providerList.innerHTML = '';
  for (const p of PROVIDERS) {
    const c = conns[p.id];
    const row = document.createElement('div');
    row.className = 'prov';

    const head = document.createElement('div');
    head.className = 'prov-head';
    const name = document.createElement('b');
    name.textContent = p.name;
    head.appendChild(name);
    if (p.note) {
      const note = document.createElement('span');
      note.className = 'note';
      note.textContent = p.note;
      head.appendChild(note);
    }
    if (p.keyUrl) {
      const a = document.createElement('a');
      a.className = 'small link';
      a.href = p.keyUrl; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = t('prov.getKey');
      head.appendChild(a);
    }
    row.appendChild(head);

    const line = document.createElement('div');
    line.className = 'row';

    if (p.id === 'custom') {
      const baseIn = document.createElement('input');
      baseIn.type = 'text';
      baseIn.placeholder = 'https://your-endpoint/v1';
      baseIn.value = c.base || '';
      baseIn.style.maxWidth = '260px';
      baseIn.addEventListener('input', () => { c.base = baseIn.value.trim(); saveConnections(); });
      line.appendChild(baseIn);
    }

    const keyIn = document.createElement('input');
    keyIn.type = 'password';
    keyIn.placeholder = p.hint || 'key';
    keyIn.value = c.key || '';
    keyIn.autocomplete = 'off';
    keyIn.spellcheck = false;
    keyIn.addEventListener('input', () => {
      c.key = keyIn.value.trim();
      c.status = 'idle'; c.msg = '';
      saveConnections();
      setProvStatus(row, c);
    });
    line.appendChild(keyIn);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ghost small';
    btn.textContent = t('prov.connect');
    btn.addEventListener('click', () => connectProvider(p.id, row, btn));
    line.appendChild(btn);

    const st = document.createElement('span');
    st.className = 'prov-status';
    line.appendChild(st);
    row.appendChild(line);
    el.providerList.appendChild(row);
    setProvStatus(row, c);
  }
}

function setProvStatus(row, c) {
  const st = row.querySelector('.prov-status');
  if (!st) return;
  st.className = 'prov-status ' + (c.status === 'ok' ? 'ok' : c.status === 'bad' ? 'bad' : '');
  if (c.status === 'ok') st.textContent = c.models.length + ' ' + t('prov.models');
  else if (c.status === 'bad') st.textContent = c.msg;
  else if (c.status === 'load') st.textContent = '…';
  else st.textContent = '';
}

async function connectProvider(id, row, btn) {
  const p = getProvider(id);
  const c = conns[id];
  if (!c.key) { c.status = 'bad'; c.msg = t('prov.needKey'); setProvStatus(row, c); return; }
  c.status = 'load';
  setProvStatus(row, c);
  if (btn) btn.disabled = true;
  try {
    const models = await listModels(p, c.key);
    if (!models.length) throw new Error(t('prov.none'));
    c.models = models;
    c.status = 'ok';
    c.msg = '';
    saveConnections();
    autoAssign();
  } catch (e) {
    c.status = 'bad';
    c.msg = String(e.message || e).slice(0, 160);
  } finally {
    if (btn) btn.disabled = false;
    setProvStatus(row, c);
    renderModelGrid();
  }
}

function connectedProviders() {
  return PROVIDERS.filter(p => conns[p.id] && conns[p.id].models.length);
}

function autoConnectSaved() {
  for (const p of PROVIDERS) {
    const c = conns[p.id];
    if (c.key && !c.models.length && c.status !== 'bad') {
      const row = [...el.providerList.children].find(r => r.querySelector('b') && r.querySelector('b').textContent === p.name);
      connectProvider(p.id, row, row ? row.querySelector('button') : null);
    }
  }
}

function autoAssign() {
  const all = [];
  for (const p of connectedProviders()) for (const m of conns[p.id].models) all.push({ providerId: p.id, model: m });
  if (!all.length) return;
  for (const role of E.ROLES) {
    const cur = parseRef(roles[role]);
    const ok = cur.providerId && conns[cur.providerId] && conns[cur.providerId].models.some(m => m.id === cur.model);
    if (!ok) {
      const ranked = rankForRole(role, all.map(a => ({ id: a.providerId + '::' + a.model.id, label: a.model.label, providerId: a.providerId, modelId: a.model.id })));
      const pick = ranked[0];
      if (pick) roles[role] = roleRef(pick.providerId, pick.modelId);
    }
  }
  saveConnections();
  renderModelGrid();
}

function renderModelGrid() {
  el.modelGrid.innerHTML = '';
  const groups = connectedProviders();
  if (!groups.length) {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = t('prov.connectFirst');
    el.modelGrid.appendChild(p);
    return;
  }
  for (const role of E.ROLES) {
    const wrap = document.createElement('label');
    wrap.className = 'role';
    const b = document.createElement('b');
    b.textContent = t('role.' + role);
    const s = document.createElement('select');
    for (const p of groups) {
      const og = document.createElement('optgroup');
      og.label = p.name;
      for (const m of conns[p.id].models) {
        const o = document.createElement('option');
        o.value = roleRef(p.id, m.id);
        o.textContent = m.label || m.id;
        og.appendChild(o);
      }
      s.appendChild(og);
    }
    const cur = roles[role];
    if (cur) s.value = cur;
    if (!s.value) {
      const first = s.querySelector('option');
      if (first) s.value = first.value;
    }
    roles[role] = s.value;
    s.addEventListener('change', () => { roles[role] = s.value; saveConnections(); });
    wrap.append(b, s);
    el.modelGrid.appendChild(wrap);
  }
  saveConnections();
}

el.refreshModels.addEventListener('click', async () => {
  for (const p of connectedProviders()) {
    const row = [...el.providerList.children].find(r => r.querySelector('b') && r.querySelector('b').textContent === p.name);
    await connectProvider(p.id, row, row ? row.querySelector('button') : null);
  }
});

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

function missingRoles() {
  return E.ROLES.filter(r => {
    const ref = parseRef(roles[r]);
    return !ref.providerId || !ref.model || !conns[ref.providerId] || !conns[ref.providerId].key;
  });
}

async function start(demoMode) {
  const idea = el.idea.value.trim();
  if (!idea) { flash(el.runTitle, t('msg.needIdea')); el.idea.focus(); return; }
  if (!demoMode) {
    if (!connectedProviders().length) { flash(el.runTitle, t('msg.needProvider')); return; }
    const missing = missingRoles();
    if (missing.length) { flash(el.runTitle, t('msg.needRoles') + ' ' + missing.join(', ')); return; }
  }

  resetRunUI();
  el.run.hidden = false;
  el.player.hidden = true;
  el.runBtn.disabled = true;
  el.demoBtn.disabled = true;
  el.stopBtn.hidden = false;
  el.runTitle.textContent = demoMode ? t('form.demo') : t('run.title');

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
      maxRepairs: Math.max(0, Math.min(4, Number(el.maxRepairs.value) || 0)),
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

// ------------------------------------------------------------------ player

function showGame(code, title, demoMode) {
  if (!current) current = { id: 'p' + Date.now().toString(36) };
  current.code = code;
  current.title = title;
  el.gameTitle.textContent = title;
  const token = 'p' + Math.random().toString(36).slice(2, 9);
  el.gameFrame.srcdoc = E.injectHarness(code, token);
  el.player.hidden = false;
  el.player.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.playHint.textContent = demoMode ? t('msg.demoDone') : t('player.hint');
}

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
