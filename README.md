# AI Game Studio 🎮

**Turn a game idea into a playable browser game.** You write the idea and description, plug in your own
[OpenRouter](https://openrouter.ai/keys) key, and an orchestrator model splits the work across roles — story and
design, code, physics review — and hands back a complete Three.js game you can play in the page and download as one
HTML file. If the game throws errors when it runs, the orchestrator sends them back to the coder and repairs until it
works.

Live app: **https://ahmedeidmansy.github.io/ai-game-studio/**

- 100% static site. No backend, no database, no accounts.
- Your API key is stored in your browser (`localStorage`) and sent only to OpenRouter.
- Free OpenRouter models work end to end. The site itself costs nothing to run.
- Try it without a key with the built-in demo.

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

Every stage is kept, so a run is fully reproducible and each project is stored in your browser and can be reopened.

### Roles are just model slots

The four roles are separate dropdowns, filled live from the OpenRouter model list (`/api/v1/models`), free models
first. Any model works, free or paid, one key for all of them. Defaults prefer free models and fall back to whatever
free model is available if a preferred id disappears.

### The generated game contract

Every generated game must be one HTML file that:

- loads Three.js from a pinned import map (`three@0.160.0`), no other libraries;
- builds every mesh procedurally — no images, models, sounds or fonts to fetch;
- writes physics by hand (gravity, velocity, sphere/AABB collision);
- uses `requestAnimationFrame` with a clamped delta time;
- works with keyboard **and** on-screen touch controls;
- has a start screen, a HUD, and reachable win and lose states with a restart that does not reload;
- avoids deprecated Three.js APIs, `alert`, `eval`, `document.write` and `localStorage` (it runs sandboxed).

That contract is what makes the output portable: the downloaded file plays offline from your desktop, and the same
file runs unchanged inside the preview frame.

### Why the validator matters

Asking a model for a game and hoping is not enough. The app runs the file for real: it injects a small harness,
executes it in a sandboxed iframe, collects the first runtime errors, and checks that a canvas exists and the loop is
actually ticking. Only then is the game shown. Errors go back to the coder as text, so the repair is targeted.

---

## Run it locally

```bash
git clone https://github.com/ahmedeidmansy/ai-game-studio.git
cd ai-game-studio
python3 -m http.server 8080
# open http://localhost:8080
```

No build step, no dependencies. Any static server works (GitHub Pages, Cloudflare Pages, Netlify, S3).

## Deploy your own copy

1. Fork this repository.
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)`.
3. Open `https://<your-user>.github.io/ai-game-studio/`.

If you fork it, update the two GitHub links in `index.html` (header and footer).

## Files

| Path | What it does |
| --- | --- |
| `index.html` | The page: idea form, key, roles, run timeline, player |
| `assets/app.css` | Styling (dark, RTL/LTR aware) |
| `js/i18n.js` | Arabic + English UI strings, language switch |
| `js/engine.js` | OpenRouter client, role prompts, the pipeline, the sandbox validator |
| `js/app.js` | UI wiring, projects in `localStorage`, download, fullscreen |
| `demo/*` | The no-key demo: a real plan, design doc and game, plus a deliberately broken build that the repair step fixes |

## Cost and privacy

- The app is static: no server sees your key, your idea, or your game. Only OpenRouter does.
- Pick models marked **Free** and a build costs nothing. Paid models show their input price per million tokens.
- The key is saved only if "remember it in this browser" is checked; uncheck it and it stays in memory for the tab.

## Status and limits

- Tested end to end in the demo path (plan → design → code → validate → repair → play) with no key.
- Real generation quality depends on the free model you pick; the free list changes often, so the app reads it live.
- Free models can be slow or rate limited. The run can be stopped at any time.
- Generated games are small arcade games by design (one file, under ~700 lines), not engines.

## License

MIT — see [LICENSE](LICENSE).

---

## بالعربي

**استوديو ألعاب بالذكاء الاصطناعي.** بتكتب فكرة لعبتك ووصفها، بتحط مفتاح OpenRouter بتاعك، والمنسّق بيوزّع الشغل على
أدوار: مصمم للقصة، مبرمج للكود، مراجع للفيزياء. النتيجة لعبة Three.js كاملة بتشتغل في المتصفح، تلعبها وتحمّلها كملف
HTML واحد. لو اللعبة طلعت أخطاء وقت التشغيل، الأخطاء بترجع للمبرمج والمنسّق بيصلّح لحد ما تشتغل.

- الموقع ستاتيك بالكامل، مفيش سيرفر ومفيش قاعدة بيانات ومفيش تسجيل.
- مفتاحك بيتخزن في متصفحك، وبيتبعت لـ OpenRouter بس.
- موديلات OpenRouter المجانية شغالة من الأول للآخر، والموقع نفسه مجاني.
- فيه تجربة جاهزة بدون مفتاح من زرار «تجربة بدون مفتاح».

التشغيل محليًا: `python3 -m http.server 8080` وبعدين افتح `http://localhost:8080`.
