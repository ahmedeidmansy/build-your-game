// github.js — publish a finished game to the visitor's own GitHub account.
// Everything happens from the browser with the visitor's own token; nothing is proxied.

const API = 'https://api.github.com';

function headers(token) {
  return {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };
}

async function gh(token, path, opts = {}) {
  const res = await fetch(API + path, { ...opts, headers: { ...headers(token), ...(opts.headers || {}) } });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text.slice(0, 200) }; }
  if (!res.ok) {
    const msg = (body && (body.message || body.error)) || ('HTTP ' + res.status);
    const err = new Error(msg);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

export async function whoami(token) {
  const me = await gh(token, '/user');
  if (!me || !me.login) throw new Error('GitHub did not accept that token');
  return me;
}

function slugify(title) {
  const ascii = String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 34)
    .replace(/^-|-$/g, '');
  const tail = Math.random().toString(36).slice(2, 6);
  return (ascii || 'my-game') + '-' + tail;
}

function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function putFile(token, owner, repo, path, content, message) {
  return gh(token, `/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`, {
    method: 'PUT',
    body: JSON.stringify({ message, content: b64(content) })
  });
}

/**
 * Create a repository on the visitor's account, put the game in it, and turn on GitHub Pages.
 * Returns { owner, repo, repoUrl, liveUrl, pagesEnabled }.
 */
export async function publishGame({ token, title, html, onStep = () => {} }) {
  const me = await whoami(token);
  const owner = me.login;
  const name = slugify(title);
  const desc = (title || 'A browser game') + ' — built with Build Your Game';

  onStep('repo');
  let repo;
  try {
    repo = await gh(token, '/user/repos', {
      method: 'POST',
      body: JSON.stringify({ name, description: desc, private: false, auto_init: false, has_issues: true, has_wiki: false })
    });
  } catch (e) {
    if (e.status === 422) throw new Error('A repository named ' + name + ' already exists on your account.');
    throw e;
  }

  onStep('game');
  // No auto_init: the first file we write creates the default branch.
  const readme =
    '# ' + (title || name) + '\n\n' +
    'A browser game built with [Build Your Game](https://github.com/ahmedeidmansy/build-your-game).\n\n' +
    'Open `index.html` in a browser, or play the hosted copy on GitHub Pages.\n\n' +
    'Built on ' + new Date().toISOString().slice(0, 10) + '.\n';
  await putFile(token, owner, name, 'index.html', html, 'Add the game');
  try { await putFile(token, owner, name, 'README.md', readme, 'Add README'); } catch { /* the game is what matters */ }

  const info = await gh(token, `/repos/${owner}/${name}`);
  const branch = info.default_branch || 'main';

  onStep('pages');
  let pagesEnabled = false;
  try {
    await gh(token, `/repos/${owner}/${name}/pages`, {
      method: 'POST',
      body: JSON.stringify({ source: { branch, path: '/' } })
    });
    pagesEnabled = true;
  } catch (e) {
    // Pages can already be enabled, or the token may lack the scope: the repo still holds the game.
    pagesEnabled = e.status === 409;
  }

  return {
    owner,
    repo: name,
    repoUrl: `https://github.com/${owner}/${name}`,
    liveUrl: `https://${owner.toLowerCase()}.github.io/${name}/`,
    pagesEnabled
  };
}
