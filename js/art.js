// art.js — image generation for game graphics, with the visitor's own key.
// Gemini (gemini-2.5-flash-image) or OpenAI (gpt-image-1 / dall-e-3).
// Everything is optional: if no image-capable key is connected, the games keep their
// procedural art and nothing fails.

import { getProvider } from './providers.js';

export const ART_KEYS = ['backdrop', 'ground', 'player', 'foe'];

export const ART_LABEL = {
  backdrop: 'backdrop', ground: 'ground texture', player: 'player', foe: 'enemy'
};

const BRIEFS = {
  backdrop: ctx =>
    `Wide background art for a 2D video game. ${ctx} ` +
    `Painterly flat-vector illustration, strong silhouette shapes, clear depth layers, moody atmospheric light. ` +
    `No characters, no text, no letters, no logo, no watermark, no border.`,
  ground: ctx =>
    `Seamless tileable ground texture for a 2D video game. ${ctx} ` +
    `Top-down flat-vector texture, even lighting, edges tile seamlessly, subtle detail that reads at small size. ` +
    `No objects, no text, no watermark.`,
  player: ctx =>
    `Video game sprite of the player character. ${ctx} ` +
    `One character only, full body, centered, three-quarter view facing the viewer, bold flat-vector shapes, clean dark outline, ` +
    `bright readable colours, plain transparent background, no ground shadow, no text, no watermark.`,
  foe: ctx =>
    `Video game sprite of an enemy or obstacle. ${ctx} ` +
    `One subject only, centered, bold flat-vector shapes, clean dark outline, menacing but readable, ` +
    `plain transparent background, no ground shadow, no text, no watermark.`
};

// Which connected provider can draw, if any. Gemini first (cheap, fast), then OpenAI.
export function imageCapability(conns) {
  const g = conns && conns.gemini && conns.gemini.key;
  if (g) return { providerId: 'gemini', key: g, kind: 'gemini', models: ['gemini-3.1-flash-image', 'gemini-2.5-flash-image'] };
  const o = conns && conns.openai && conns.openai.key;
  if (o) return { providerId: 'openai', key: o, kind: 'openai', models: ['gpt-image-1', 'dall-e-3'] };
  return null;
}

export function hasImageProvider(conns) { return !!imageCapability(conns); }

function contextFor({ idea, design, plan }) {
  const bits = [];
  if (idea) bits.push('Game: ' + String(idea).slice(0, 200) + '.');
  if (plan && plan.title) bits.push('Title: ' + String(plan.title).slice(0, 80) + '.');
  const d = String(design || '').replace(/\s+/g, ' ').slice(0, 500);
  if (d) bits.push('Art direction: ' + d);
  return bits.join(' ');
}

function shortMsg(e) { return String((e && e.message) || e).slice(0, 160); }

async function geminiImage(cap, prompt, model, signal, aspect = '1:1') {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) +
    ':generateContent?key=' + encodeURIComponent(cap.key);
  const attempt = async (modalities, withAspect = true) => {
    const generationConfig = { responseModalities: modalities };
    if (withAspect) generationConfig.imageConfig = { aspectRatio: aspect };
    const res = await fetch(url, {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig })
    });
    const text = await res.text();
    let j = null; try { j = JSON.parse(text); } catch { j = null; }
    return { res, j, text };
  };
  let out = await attempt(['IMAGE'], true);
  if (!out.res.ok && /imageConfig|aspectRatio|Unknown name/i.test(out.text || '')) out = await attempt(['IMAGE'], false);
  if (!out.res.ok && /modality|responseModalit/i.test(out.text || '')) out = await attempt(['TEXT', 'IMAGE'], false);
  if (!out.res.ok) {
    const m = (out.j && out.j.error && out.j.error.message) || ('HTTP ' + out.res.status);
    throw new Error(m);
  }
  const parts = (((out.j || {}).candidates || [])[0] || {}).content && ((out.j.candidates[0].content.parts) || []);
  const img = (parts || []).find(p => p.inlineData || p.inline_data);
  const data = img && (img.inlineData || img.inline_data);
  if (!data || !data.data) throw new Error('no image in the reply');
  const mime = data.mimeType || data.mime_type || 'image/png';
  return { mime, b64: data.data, dataUrl: 'data:' + mime + ';base64,' + data.data };
}

async function openaiImage(cap, prompt, model, signal) {
  const provider = getProvider('openai');
  const base = ((provider && provider.base) || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const size = model === 'gpt-image-1' ? '1024x1024' : '1024x1024';
  const body = { model, prompt, n: 1, size };
  if (model === 'dall-e-3') body.response_format = 'b64_json';
  const res = await fetch(base + '/images/generations', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cap.key },
    body: JSON.stringify(body)
  });
  const text = await res.text();
  let j = null; try { j = JSON.parse(text); } catch { j = null; }
  if (!res.ok) {
    const m = (j && j.error && j.error.message) || ('HTTP ' + res.status);
    throw new Error(m);
  }
  const item = ((j || {}).data || [])[0] || {};
  if (!item.b64_json) throw new Error('no image in the reply');
  return { mime: 'image/png', b64: item.b64_json, dataUrl: 'data:image/png;base64,' + item.b64_json };
}

async function drawOne(cap, prompt, signal, aspect) {
  let lastErr = null;
  for (const model of cap.models) {
    try {
      if (cap.kind === 'gemini') return { ...(await geminiImage(cap, prompt, model, signal, aspect)), model };
      return { ...(await openaiImage(cap, prompt, model, signal)), model };
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      lastErr = e;
      // a missing model is worth one retry on the next name; anything else is final
      if (!/model|not found|does not exist|unsupported/i.test(String(e.message || ''))) break;
    }
  }
  throw lastErr || new Error('image generation failed');
}

// Generate the art set. Never throws for a single failed image: it reports it.
export async function generateArt({ idea, design, plan, cap, signal, onProgress = () => {} }) {
  if (!cap) return { art: {}, failed: [], skipped: 'no image-capable key' };
  const ctx = contextFor({ idea, design, plan });
  const art = {};
  const failed = [];
  for (const key of ART_KEYS) {
    onProgress(key, 'run');
    try {
      const img = await drawOne(cap, BRIEFS[key](ctx), signal, key === 'backdrop' ? '16:9' : '1:1');
      art[key] = img;
      onProgress(key, 'done', img.model);
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      failed.push(key + ': ' + shortMsg(e));
      onProgress(key, 'fail', shortMsg(e));
    }
  }
  return { art, failed };
}

// Put the generated images in front of the game as window.BYG_ART.
export function injectArt(html, art) {
  if (!art || !Object.keys(art).length) return html;
  const data = {};
  for (const [k, v] of Object.entries(art)) data[k] = v.dataUrl;
  const tag = '<script>window.BYG_ART=' + JSON.stringify(data) + ';</script>';
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, tag + '\n</head>');
  return tag + '\n' + html;
}

// Godot: the same images as project files.
export function artFiles(art) {
  const files = {};
  for (const [k, v] of Object.entries(art || {})) {
    files['assets/gen/' + k + '.png'] = { b64: v.b64 };
  }
  return files;
}

export function artNote(keys, target) {
  if (!keys || !keys.length) return '';
  if (target === 'godot') {
    return 'GENERATED ART: the project already contains these image files: ' +
      keys.map(k => 'res://assets/gen/' + k + '.png').join(', ') + '.\n' +
      'Use them where they fit: a TextureRect or Sprite2D backdrop behind the play area, the ground texture on the floor, ' +
      'Sprite2D textures for the player and the enemies. Load them defensively, for example:\n' +
      '  func art(name: String) -> Texture2D:\n' +
      '      var p := "res://assets/gen/" + name + ".png"\n' +
      '      return load(p) if ResourceLoader.exists(p) else null\n' +
      'If art() returns null, keep the procedural drawing. Never crash or stall when a texture is missing. ' +
      'Do not reference any other image path.';
  }
  return 'GENERATED ART: the page defines window.BYG_ART, an object of image data URLs under the keys ' +
    keys.join(', ') + '. Use them as textures where they fit (backdrop for the sky or far layer, ground for the floor, ' +
    'player and foe for the main sprites) by creating Image objects from the data URL and painting or mapping them. ' +
    'Guard every use: if window.BYG_ART or a key is missing, draw procedurally as before. Never let an image load block the loop.';
}
