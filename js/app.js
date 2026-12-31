// app.js — واجهة الاستخدام / UI wiring
import { initLang, setLang, toggleLang, t, getLang } from './i18n.js';
import * as E from './engine.js';

const $ = s => document.querySelector(s);
const el = {
  form: $('#form'), idea: $('#idea'), details: $('#details'),
  genre: $('#genre'), scope: $('#scope'), gameLang: $('#gameLang'),
  modelGrid: $('#modelGrid'), refreshModels: $('#refreshModels'), showPaid: $('#showPaid'),
  maxRepairs: $('#maxRepairs'),
  apiKey: $('#apiKey'), checkKey: $('#checkKey'), rememberKey: $('#rememberKey'), keyStatus: $('#keyStatus'),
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

let allModels = [];
let sel = {};
let current = null;          // { code, title, id }
let abortCtl = null;
let timerInt = null;
let memKey = '';

// ------------------------------------------------------------------ boot

initLang();
fillSelect(el.genre, GENRES, 'genre.');
fillSelect(el.scope, SCOPES, 'scope.');
fillSelect(el.gameLang, LANGS, 'lang.');
el.gameLang.value = 'ar';

const savedKey = localStorage.getItem('aigs.key') || '';
if (savedKey) { el.apiKey.value = savedKey; memKey = savedKey; }
sel = JSON.parse(localStorage.getItem('aigs.models') || '{}');
renderProjects();
loadModels();
applyLangExtras();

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
  // re-render dynamic text that is not data-i18n
  const g = el.genre.value, s = el.scope.value, l = el.gameLang.value;
  fillSelect(el.genre, GENRES, 'genre.');
  fillSelect(el.scope, SCOPES, 'scope.');
  fillSelect(el.gameLang, LANGS, 'lang.');
  el.genre.value = g; el.scope.value = s; el.gameLang.value = l;
  renderModelGrid();
  renderProjects();
  applyLangExtras();
  el.keyStatus.textContent = '';
  el.keyStatus.className = 'status';
});

// ------------------------------------------------------------------ models

async function loadModels() {
  el.keyStatus.textContent = t('msg.loading');
  el.keyStatus.className = 'status';
  try {
    allModels = await E.listModels();
    if (!sel.planner || !sel.coder) sel = E.pickDefaults(allModels);
    renderModelGrid();
    el.keyStatus.textContent = '';
  } catch (e) {
    el.keyStatus.textContent = t('msg.noModels');
    el.keyStatus.className = 'status bad';
    console.error(e);
  }
}

function renderModelGrid() {
  const free = allModels.filter(E.isFree);
  const pool = el.showPaid && el.showPaid.checked ? allModels : (free.length ? free : allModels);
  el.modelGrid.innerHTML = '';
  for (const role of E.ROLES) {
    const wrap = document.createElement('label');
    wrap.className = 'role';
    const b = document.createElement('b');
    b.textContent = t('role.' + role);
    const s = document.createElement('select');
    if (!pool.some(m => m.id === sel[role]) && sel[role]) {
      const o = document.createElement('option');
      o.value = sel[role]; o.textContent = sel[role] + ' (?)';
      s.appendChild(o);
    }
    for (const m of pool) {
      const o = document.createElement('option');
      o.value = m.id;
      const p = m.pricing || {};
      const price = E.isFree(m) ? '' : ' · $' + (Number(p.prompt) * 1e6).toFixed(2) + '/M in';
      o.textContent = E.modelLabel(m) + price;
      s.appendChild(o);
    }
    s.value = sel[role] || (pool[0] && pool[0].id) || '';
    s.addEventListener('change', () => { sel[role] = s.value; localStorage.setItem('aigs.models', JSON.stringify(sel)); });
    sel[role] = s.value;
    const note = document.createElement('span');
    const m = allModels.find(x => x.id === sel[role]);
    note.className = 'free';
    note.textContent = m ? (E.isFree(m) ? 'Free' : 'Paid') : '';
    wrap.append(b, s, note);
    el.modelGrid.appendChild(wrap);
  }
  localStorage.setItem('aigs.models', JSON.stringify(sel));
}

el.refreshModels.addEventListener('click', loadModels);
el.showPaid.addEventListener('change', renderModelGrid);

// ------------------------------------------------------------------ key

el.apiKey.addEventListener('input', () => {
  memKey = el.apiKey.value.trim();
  if (el.rememberKey.checked) localStorage.setItem('aigs.key', memKey);
  else localStorage.removeItem('aigs.key');
});
el.rememberKey.addEventListener('change', () => {
  if (el.rememberKey.checked) localStorage.setItem('aigs.key', memKey);
  else localStorage.removeItem('aigs.key');
});

el.checkKey.addEventListener('click', async () => {
  const key = el.apiKey.value.trim();
  if (!key) { el.keyStatus.textContent = t('msg.needKey'); el.keyStatus.className = 'status bad'; return; }
  el.keyStatus.textContent = '…';
  el.keyStatus.className = 'status';
  try {
    const info = await E.checkKey(key);
    const bits = [];
    if (info.label) bits.push(info.label);
    if (typeof info.usage === 'number') bits.push('usage ' + info.usage.toFixed(3));
    if (info.limit != null) bits.push('limit ' + info.limit);
    if (info.is_free_tier) bits.push('free tier');
    el.keyStatus.textContent = t('msg.keyOk') + (bits.length ? ' — ' + bits.join(' · ') : '');
    el.keyStatus.className = 'status ok';
  } catch (e) {
    el.keyStatus.textContent = t('msg.keyBad') + ' — ' + e.message.slice(0, 140);
    el.keyStatus.className = 'status bad';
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

async function start(demoMode) {
  const idea = el.idea.value.trim();
  if (!idea) { flash(el.runTitle, t('msg.needIdea')); el.idea.focus(); return; }
  const key = el.apiKey.value.trim();
  if (!demoMode && !key) { flash(el.runTitle, t('msg.needKey')); el.apiKey.focus(); return; }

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
      models: { planner: sel.planner, designer: sel.designer, coder: sel.coder, reviewer: sel.reviewer },
      key,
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
  setTimeout(() => { node.textContent = prev; node.className = 'card-title'; }, 2600);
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
