// account.js — حسابات ومزامنة المشاريع على Supabase (الخطة المجانية)
// لا مكتبات خارجية: REST + Auth مباشرة، فالموقع يفضل ستاتيك بالكامل.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const SESSION_KEY = 'aigs.session';
const TABLE = 'byg_projects';

export function configured() { return !!(SUPABASE_URL && SUPABASE_ANON_KEY); }
const base = () => SUPABASE_URL.replace(/\/+$/, '');

function readSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } }
function writeSession(s) { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); }
export function currentUser() { const s = readSession(); return (s && s.user) ? s.user : null; }
export function currentSession() { return readSession(); }

async function call(path, { method = 'GET', body, token, extra = {} } = {}) {
  const headers = { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json', ...extra };
  if (token) headers.Authorization = 'Bearer ' + token;
  const r = await fetch(base() + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!r.ok) {
    const msg = (data && (data.msg || data.message || data.error_description || data.error || data.hint)) || ('HTTP ' + r.status);
    const err = new Error(msg); err.status = r.status; err.data = data; throw err;
  }
  return data;
}

export async function signUp(email, password) {
  const d = await call('/auth/v1/signup', { method: 'POST', body: { email, password } });
  if (d && d.access_token) { writeSession(d); return { signedIn: true, user: d.user }; }
  return { signedIn: false, needsConfirm: true, user: d && d.user };
}

export async function signIn(email, password) {
  const d = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  writeSession(d);
  return d.user;
}

export async function refresh() {
  const s = readSession();
  if (!s || !s.refresh_token) return null;
  try {
    const d = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } });
    // the refresh reply never carries the provider token: keep the GitHub one we already have
    const merged = { ...d, provider_token: d.provider_token || s.provider_token, provider_refresh_token: d.provider_refresh_token || s.provider_refresh_token };
    writeSession(merged);
    return merged.user;
  } catch { writeSession(null); return null; }
}

export async function signOut() {
  const s = readSession();
  writeSession(null);
  if (s && s.access_token) { try { await call('/auth/v1/logout', { method: 'POST', token: s.access_token }); } catch {} }
}

async function authed(path, opts = {}) {
  let s = readSession();
  if (!s || !s.access_token) throw new Error('not signed in');
  try { return await call(path, { ...opts, token: s.access_token }); }
  catch (e) {
    if (e.status === 401) { const u = await refresh(); if (u) return await call(path, { ...opts, token: readSession().access_token }); }
    throw e;
  }
}

// المشاريع: كل مشروع صف واحد، والكود والجولات جوه data
export async function listProjects() {
  const rows = await authed(`/rest/v1/${TABLE}?select=id,title,data,updated_at&order=updated_at.desc&limit=100`);
  return (rows || []).map(r => ({ ...(r.data || {}), id: r.id, title: r.title || (r.data && r.data.title) || '', updated_at: r.updated_at }));
}

export async function saveProject(p) {
  const u = currentUser();
  if (!u) throw new Error('not signed in');
  const row = { id: p.id, user_id: u.id, title: (p.title || p.idea || 'game').slice(0, 200), data: p, updated_at: new Date().toISOString() };
  await authed(`/rest/v1/${TABLE}?on_conflict=id`, {
    method: 'POST', body: row,
    extra: { Prefer: 'resolution=merge-duplicates,return=minimal' }
  });
  return true;
}

export async function deleteProject(id) {
  await authed(`/rest/v1/${TABLE}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', extra: { Prefer: 'return=minimal' } });
}

// ---------------------------------------------------------------- GitHub sign-in (OAuth via Supabase)

// One click: GitHub authorises us, Supabase hands back a session plus the visitor's own
// GitHub token (provider_token), which is what publishes the game to their repositories.
export function githubAuthUrl(redirectTo, scopes = 'public_repo') {
  const q = new URLSearchParams({ provider: 'github', redirect_to: redirectTo, scopes });
  return base() + '/auth/v1/authorize?' + q.toString();
}

export function signInWithGitHub(redirectTo) {
  location.href = githubAuthUrl(redirectTo || (location.origin + location.pathname));
}

// Read the #access_token=…&provider_token=… fragment Supabase sends back, store it, clean the URL.
export async function captureOAuthRedirect() {
  const hash = String(location.hash || '').replace(/^#/, '');
  if (!hash || !/[?&]?access_token=/.test('?' + hash)) return null;
  const p = new URLSearchParams(hash);
  const access_token = p.get('access_token');
  if (!access_token) return null;
  const session = {
    access_token,
    refresh_token: p.get('refresh_token') || '',
    expires_at: Number(p.get('expires_at')) || 0,
    token_type: p.get('token_type') || 'bearer',
    provider_token: p.get('provider_token') || '',
    provider_refresh_token: p.get('provider_refresh_token') || '',
    user: null
  };
  try { session.user = await call('/auth/v1/user', { token: access_token }); } catch { session.user = null; }
  writeSession(session);
  try { history.replaceState(null, '', location.pathname + location.search); } catch {}
  return session;
}

// The visitor's own GitHub token, when they signed in with GitHub.
export function githubToken() {
  const s = readSession();
  return (s && s.provider_token) ? s.provider_token : '';
}

export function signOutGitHubLocal() {
  const s = readSession();
  if (s) writeSession({ ...s, provider_token: '', provider_refresh_token: '' });
}
