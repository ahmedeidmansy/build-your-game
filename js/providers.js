// providers.js — direct connections to each AI provider, from the browser, with the user's own key.
// Each provider exposes: listModels(key, base) and chat({key, base, model, messages, maxTokens, temperature, signal, onProgress}).
// No server is involved: the key goes from this tab to the provider's own API.

export const PROVIDERS = [
  {
    id: 'google', name: 'Google Gemini', kind: 'gemini',
    base: 'https://generativelanguage.googleapis.com/v1beta',
    keyUrl: 'https://aistudio.google.com/apikey', hint: 'AIza…',
    note: 'free tier available'
  },
  {
    id: 'openai', name: 'OpenAI', kind: 'openai', base: 'https://api.openai.com/v1',
    keyUrl: 'https://platform.openai.com/api-keys', hint: 'sk-…', note: 'paid'
  },
  {
    id: 'anthropic', name: 'Anthropic (Claude)', kind: 'anthropic', base: 'https://api.anthropic.com/v1',
    keyUrl: 'https://console.anthropic.com/settings/keys', hint: 'sk-ant-…', note: 'paid'
  },
  {
    id: 'deepseek', name: 'DeepSeek', kind: 'openai', base: 'https://api.deepseek.com/v1',
    keyUrl: 'https://platform.deepseek.com/api_keys', hint: 'sk-…', note: 'cheap'
  },
  {
    id: 'groq', name: 'Groq', kind: 'openai', base: 'https://api.groq.com/openai/v1',
    keyUrl: 'https://console.groq.com/keys', hint: 'gsk_…', note: 'free tier available'
  },
  {
    id: 'mistral', name: 'Mistral', kind: 'openai', base: 'https://api.mistral.ai/v1',
    keyUrl: 'https://console.mistral.ai/api-keys', hint: '…', note: 'free tier available'
  },
  {
    id: 'xai', name: 'xAI (Grok)', kind: 'openai', base: 'https://api.x.ai/v1',
    keyUrl: 'https://console.x.ai', hint: 'xai-…', note: 'paid'
  },
  {
    id: 'custom', name: 'Custom (OpenAI-compatible)', kind: 'openai', base: '',
    keyUrl: '', hint: 'key', note: 'any endpoint that speaks /chat/completions'
  }
];

export function getProvider(id) {
  return PROVIDERS.find(p => p.id === id) || null;
}

export function roleRef(providerId, model) { return providerId + '::' + model; }
export function parseRef(ref) {
  const i = String(ref || '').indexOf('::');
  if (i < 0) return { providerId: '', model: '' };
  return { providerId: ref.slice(0, i), model: ref.slice(i + 2) };
}

// ---------------------------------------------------------------- helpers

async function sse(res, onEvent) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      let j;
      try { j = JSON.parse(payload); } catch { continue; }
      onEvent(j);
    }
  }
}

async function fail(res, who) {
  const raw = await res.text().catch(() => '');
  let msg = raw.slice(0, 300);
  try {
    const j = JSON.parse(raw);
    msg = (j.error && (j.error.message || j.error)) || j.message || msg;
    if (typeof msg !== 'string') msg = JSON.stringify(msg).slice(0, 300);
  } catch {}
  throw new Error(who + ' ' + res.status + ': ' + msg);
}

function splitSystem(messages) {
  const sys = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
  const rest = messages.filter(m => m.role !== 'system').map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));
  return { sys, rest };
}

// ---------------------------------------------------------------- OpenAI-compatible

function isReasoningModel(model) {
  return /^(o[134]|gpt-5|gpt5)/i.test(String(model || '')) || /-reason/i.test(String(model || ''));
}

async function openaiChat({ base, key, model, messages, maxTokens, temperature, signal, onProgress }) {
  if (!base) throw new Error('Missing base URL for this provider');
  const url = base.replace(/\/+$/, '') + '/chat/completions';
  const reasoning = isReasoningModel(model);

  async function attempt(useCompletionTokens, withTemperature) {
    const body = { model, messages, stream: true };
    if (useCompletionTokens) body.max_completion_tokens = maxTokens;
    else body.max_tokens = maxTokens;
    if (withTemperature) body.temperature = temperature;
    return fetch(url, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(body)
    });
  }

  let res = await attempt(false, !reasoning);
  if (!res.ok && res.status === 400) {
    const peek = await res.clone().text().catch(() => '');
    if (/max_completion_tokens|max_tokens/i.test(peek) && !/max_tokens is required/i.test(peek)) {
      res = await attempt(true, !reasoning);
    }
    if (!res.ok && /temperature/i.test(peek)) {
      const peek2 = await res.clone().text().catch(() => '');
      if (/temperature/i.test(peek2)) res = await attempt(true, false);
    }
  }
  if (!res.ok) await fail(res, 'API');

  let text = '';
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('event-stream')) {
    const j = await res.json();
    text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    if (!text) throw new Error('Empty reply from ' + model);
    return { text, chars: text.length };
  }
  await sse(res, j => {
    if (j.error) throw new Error((j.error.message || 'provider error').slice(0, 300));
    const ch = j.choices && j.choices[0];
    const d = (ch && ch.delta) || {};
    if (d.content) { text += d.content; if (onProgress) onProgress(text.length); }
  });
  if (!text) throw new Error('Empty reply from ' + model);
  return { text, chars: text.length };
}

async function openaiModels({ base, key }) {
  if (!base) throw new Error('Missing base URL');
  const res = await fetch(base.replace(/\/+$/, '') + '/models', { headers: { Authorization: 'Bearer ' + key } });
  if (!res.ok) await fail(res, 'Models');
  const j = await res.json();
  return (j.data || []).map(m => ({ id: m.id, label: m.id })).filter(m => m.id);
}

// ---------------------------------------------------------------- Anthropic

async function anthropicChat({ base, key, model, messages, maxTokens, temperature, signal, onProgress }) {
  const { sys, rest } = splitSystem(messages);
  const body = { model, max_tokens: maxTokens, temperature, stream: true, messages: rest };
  if (sys) body.system = sys;
  const res = await fetch(base.replace(/\/+$/, '') + '/messages', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) await fail(res, 'Claude');
  let text = '';
  await sse(res, j => {
    if (j.type === 'content_block_delta' && j.delta && j.delta.text) {
      text += j.delta.text;
      if (onProgress) onProgress(text.length);
    }
    if (j.type === 'error') throw new Error((j.error && j.error.message) || 'Claude error');
  });
  if (!text) throw new Error('Empty reply from ' + model);
  return { text, chars: text.length };
}

async function anthropicModels({ base, key }) {
  const res = await fetch(base.replace(/\/+$/, '') + '/models?limit=100', {
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
  });
  if (!res.ok) await fail(res, 'Models');
  const j = await res.json();
  return (j.data || []).map(m => ({ id: m.id, label: m.display_name || m.id }));
}

// ---------------------------------------------------------------- Google Gemini

async function geminiChat({ base, key, model, messages, maxTokens, temperature, signal, onProgress }) {
  const { sys, rest } = splitSystem(messages);
  const contents = rest.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const body = { contents, generationConfig: { temperature, maxOutputTokens: maxTokens } };
  if (sys) body.systemInstruction = { parts: [{ text: sys }] };
  const url = base.replace(/\/+$/, '') + '/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse&key=' + encodeURIComponent(key);
  const res = await fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) await fail(res, 'Gemini');
  let text = '';
  await sse(res, j => {
    if (j.error) throw new Error((j.error.message || 'Gemini error').slice(0, 300));
    const c = j.candidates && j.candidates[0];
    const parts = (c && c.content && c.content.parts) || [];
    for (const p of parts) if (p.text) { text += p.text; if (onProgress) onProgress(text.length); }
  });
  if (!text) throw new Error('Empty reply from ' + model);
  return { text, chars: text.length };
}

async function geminiModels({ base, key }) {
  const res = await fetch(base.replace(/\/+$/, '') + '/models?pageSize=200&key=' + encodeURIComponent(key));
  if (!res.ok) await fail(res, 'Models');
  const j = await res.json();
  return (j.models || [])
    .filter(m => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'))
    .map(m => ({ id: String(m.name || '').replace(/^models\//, ''), label: (m.displayName || m.name || '').replace(/^models\//, '') }))
    .filter(m => m.id);
}

// ---------------------------------------------------------------- public API

export async function listModels(provider, key) {
  if (!provider) throw new Error('Unknown provider');
  if (provider.kind === 'anthropic') return anthropicModels({ base: provider.base, key });
  if (provider.kind === 'gemini') return geminiModels({ base: provider.base, key });
  return openaiModels({ base: provider.base, key });
}

export async function chat(provider, { key, model, messages, maxTokens = 6000, temperature = 0.7, signal, onProgress }) {
  if (!provider) throw new Error('Unknown provider');
  if (!key) throw new Error('Missing key for ' + provider.name);
  if (provider.kind === 'anthropic') return anthropicChat({ base: provider.base, key, model, messages, maxTokens, temperature, signal, onProgress });
  if (provider.kind === 'gemini') return geminiChat({ base: provider.base, key, model, messages, maxTokens, temperature, signal, onProgress });
  return openaiChat({ base: provider.base, key, model, messages, maxTokens, temperature, signal, onProgress });
}

// Rank a model list for a role, so the app can pick a sensible default without hardcoded ids
// that may be retired. Newer/larger models score higher by name.
const ROLE_HINTS = {
  planner: [/pro|opus|sonnet|gpt-5|gpt-4\.1|gpt-4o|gemini-3|gemini-2\.5-pro|deepseek-reasoner|deepseek-chat|llama-4|grok-4|large|medium/i],
  designer: [/pro|opus|sonnet|gpt-5|gpt-4|gemini-3|gemini-2\.5|deepseek-chat|llama-4|grok-4|large|medium/i],
  coder: [/coder|code|sonnet|opus|gpt-5|gpt-4|gemini-3|gemini-2\.5|deepseek-chat|deepseek-coder|qwen|llama-4|grok-4|large/i],
  reviewer: [/pro|sonnet|opus|gpt-5|gpt-4|gemini-3|gemini-2\.5|deepseek-chat|llama-4|grok-4|large|medium/i]
};
const AVOID = [/embed|whisper|tts|audio|image|vision-only|realtime|moderation|dall|guard|rerank|transcribe/i];

export function rankForRole(role, models) {
  const hints = ROLE_HINTS[role] || [];
  return models
    .filter(m => !AVOID.some(r => r.test(m.id)))
    .map(m => {
      let score = 0;
      for (const h of hints) if (h.test(m.id)) score += 2;
      if (/mini|nano|tiny|small|lite|flash-lite/i.test(m.id)) score -= 3;
      return { m, score };
    })
    .sort((a, b) => b.score - a.score)
    .map(x => x.m);
}
