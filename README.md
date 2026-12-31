# Build Your Game 🎮

**Turn a game idea into a playable browser game.** You write the idea and description, connect your own API key for
each AI provider you use, and an orchestrator model splits the work across roles — story and design, code, physics
review — then hands back a complete Three.js game you can play in the page and download as one HTML file. If the game
throws errors when it runs, the orchestrator sends them back to the coder and repairs until it works.

**It is a website.** Nothing to install: open the page, type an idea, press build.

Live app: **https://ahmedeidmansy.github.io/build-your-game/**

- 100% static site. No backend, no database, no accounts.
- Bring your own keys. Each key is stored in your browser (`localStorage`) and sent only to the company that owns the
  model — never to us, because there is no "us" server.
- Works with Google Gemini, OpenAI, Anthropic (Claude), DeepSeek, Groq, Mistral, xAI (Grok), and any
  OpenAI-compatible endpoint.
- Mix providers in one build: the designer can be Gemini, the coder Claude, the reviewer DeepSeek.
- Try it with no key at all using the built-in demo.

---

## How it works

```
idea + description
        │
        ▼
  ┌─────────────┐   plan (JSON): title, core loop, entities, controls, win/lose, tasks
  │ Orchestrator │
  └──────┬──────┘
         ▼
  ┌─────────────┐   game design document: concrete numbers, entity list, ordered tasks
  │  Designer   │
  └──────┬──────┘
         ▼
  ┌─────────────┐   one self-contained HTML file (Three.js from an import map, no assets)
  │    Coder    │
  └──────┬──────┘
         ▼
  ┌─────────────┐   the game is actually executed in a hidden sandboxed iframe.
  │  Validator  │   window.onerror, unhandled rejections and console.error are collected,
  └──────┬──────┘   plus a probe that checks a canvas exists and the animation loop is running.
         │ errors?
         ├──────────────► Repair: the coder gets the exact runtime errors, returns a full fixed file, re-validate.
         ▼ clean
  ┌─────────────┐   physics + gameplay review (delta time, gravity, collision, camera, touch, restart,
  │  Reviewer   │   reachable win/lose, deprecated Three.js APIs) → high/medium issues get one repair + re-check.
  └──────┬──────┘
         ▼
   playable game + download (.html)
```

Every stage is kept, so a run is reproducible and each project is stored in your browser and can be reopened.

### Four roles, any provider

The four roles are separate dropdowns filled from the live model list of every provider you connected. Nothing is
hardcoded: the app asks each provider for its own models, so a retired model id never breaks a build. Defaults are
ranked by name for the role (bigger/better models first, small or embedding models filtered out).

### The generated game contract

Every generated game must be one HTML file that:

- loads Three.js from a pinned import map (`three@0.160.0`), no other libraries;
- builds every mesh procedurally — no images, models, sounds or fonts to fetch;
- writes physics by hand (gravity, velocity, sphere/AABB collision);
- uses `requestAnimationFrame` with a clamped delta time;
- works with keyboard **and** on-screen touch controls;
- has a start screen, a HUD, and reachable win and lose states with a restart that does not reload;
- avoids deprecated Three.js APIs, `alert`, `eval`, `document.write` and `localStorage` (it runs sandboxed).

That contract is what makes the output portable: the downloaded file plays from your desktop, and the same file runs
unchanged inside the preview frame.

### Why the validator matters

Asking a model for a game and hoping is not enough. The app runs the file for real: it injects a small harness,
executes it in a sandboxed iframe, collects the first runtime errors, and checks that a canvas exists and the loop is
actually ticking. Only then is the game shown. Errors go back to the coder as text, so the repair is targeted.

---

## Run it locally

```bash
git clone https://github.com/ahmedeidmansy/build-your-game.git
cd build-your-game
python3 -m http.server 8080
# open http://localhost:8080
```

No build step, no dependencies. Any static server works (GitHub Pages, Cloudflare Pages, Netlify, S3).

## Deploy your own copy

1. Fork this repository.
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)`.
3. Open `https://<your-user>.github.io/build-your-game/`.

If you fork it, update the two GitHub links in `index.html` (header and footer).

## Files

| Path | What it does |
| --- | --- |
| `index.html` | The page: idea form, provider keys, roles, run timeline, player |
| `assets/app.css` | Styling (dark, RTL/LTR aware) |
| `js/i18n.js` | Arabic + English UI strings, language switch |
| `js/providers.js` | One adapter per provider: model list + streaming chat (OpenAI-compatible, Anthropic, Gemini) |
| `js/engine.js` | Role prompts, the orchestrator pipeline, the sandbox validator |
| `js/app.js` | UI wiring, connections, projects in `localStorage`, download, fullscreen |
| `demo/*` | The no-key demo: a real plan, design doc and game, plus a deliberately broken build that the repair step fixes |

## Providers and browser access

All providers are called directly from the tab, so each one must allow browser requests (CORS). The adapters use:

| Provider | Endpoint | Auth |
| --- | --- | --- |
| Google Gemini | `generativelanguage.googleapis.com/v1beta` | `?key=` |
| OpenAI | `api.openai.com/v1` | `Authorization: Bearer` |
| Anthropic | `api.anthropic.com/v1` | `x-api-key` + `anthropic-dangerous-direct-browser-access: true` |
| DeepSeek | `api.deepseek.com/v1` | `Authorization: Bearer` |
| Groq | `api.groq.com/openai/v1` | `Authorization: Bearer` |
| Mistral | `api.mistral.ai/v1` | `Authorization: Bearer` |
| xAI | `api.x.ai/v1` | `Authorization: Bearer` |
| Custom | any `/chat/completions` endpoint | `Authorization: Bearer` |

A provider's model list is read live with your key, so the dropdowns always match what that key can actually use.

## Cost and privacy

- The app is static: no server sees your keys, your idea, or your game. Only the provider you call does.
- Gemini, Groq and Mistral have free tiers, so you can build without paying anything. Paid providers bill your own
  account at their normal rates — the app never touches money.
- Keys live in `localStorage`. Use the "disconnect" state (clear the field) on a shared machine.

## Status and limits

- The demo path (plan → design → code → validate → repair → play) is tested end to end with no key.
- Real build quality depends on the model you pick for each role; the stronger the coder model, the better the game.
- Free tiers can be slow or rate limited. The run can be stopped at any time.
- Generated games are small arcade games by design (one file, under ~700 lines), not engines.

## License

MIT — see [LICENSE](LICENSE).

---

## بالعربي

**Build Your Game** — موقع، مش برنامج. بتكتب فكرة لعبتك ووصفها، بتوصّل مفاتيح الـ API بتاعتك لكل شركة بتستخدمها
(Google Gemini، OpenAI، Claude، DeepSeek، Groq…)، والمنسّق بيوزّع الشغل على أدوار: مصمم للقصة، مبرمج للكود، مراجع
للفيزياء. النتيجة لعبة Three.js كاملة بتشتغل في المتصفح، تلعبها وتحمّلها كملف HTML واحد. لو اللعبة طلعت أخطاء وقت
التشغيل، الأخطاء بترجع للمبرمج والمنسّق بيصلّح لحد ما تشتغل.

- الموقع ستاتيك بالكامل، مفيش سيرفر ومفيش قاعدة بيانات ومفيش تسجيل.
- كل مفتاح بيتخزن في متصفحك، وبيتبعت للشركة صاحبة الموديل بس.
- تقدر تخلط موديلات من شركات مختلفة في نفس المشروع.
- فيه تجربة جاهزة بدون مفتاح من زرار «تجربة بدون مفتاح».

التشغيل محليًا: `python3 -m http.server 8080` وبعدين افتح `http://localhost:8080`.
