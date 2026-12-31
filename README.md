# Build Your Game 🎮

**A game factory.** Write an idea, connect your own AI key, and the site builds a real **Godot 4 desktop game**: the
project lands on your own GitHub, GitHub Actions compiles it into a **Windows .exe**, and you download it from a release
and play it on your laptop like any other game. A browser game is available as the other output. You write the idea and description, paste your own API key for the
AI company you use (one field per provider, nothing else to configure), and an orchestrator model splits the work
across roles — story and design, code, physics review — then hands back a complete Three.js game you can play in the
page, download as one HTML file, or publish straight to your own GitHub account. If the game throws errors when it
runs, the orchestrator sends them back to the coder and repairs until it works.

**It is a website.** Nothing to install: open the page, type an idea, press build.

Live app: **https://ahmedeidmansy.github.io/build-your-game/**

| Output | What you get |
| --- | --- |
| **Windows game** (default) | A Godot 4 project on your GitHub + a GitHub Actions build that publishes `Game-Windows.zip` to a release. Download, unzip, double-click. |
| **Browser game** | One self-contained Three.js HTML file you can play in the page, download, or publish to a repo. |

- 100% static site. No backend, no database, no accounts.
- Bring your own keys. Each key is stored in your browser (`localStorage`) and sent only to the company that owns the
  model — never to us, because there is no "us" server.
- No model picking, no role setup: the app ranks the models your key can actually use and assigns the four roles itself.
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

### Four roles, assigned for you

Nothing is hardcoded and nothing is asked. When a key is pasted, the app reads that provider's live model list, ranks
it per role (bigger, more capable models first; small, embedding and media models filtered out), gives each role a
different model when the pool allows it, and can mix providers inside one build. A retired model id can never break a
build because the list always comes from the provider.

### Publish to your own GitHub

When a game is ready, paste a GitHub token with `public_repo` and press publish. The app creates a repository on
*your* account, commits `index.html` and `README.md`, and turns on GitHub Pages, then gives you both links. The game,
the repo and the site belong to you.

Why a token rather than a one-click OAuth button: GitHub's OAuth and device-flow endpoints send no CORS headers, so a
static page cannot exchange a code for a token — that needs a server holding a client secret. The token field keeps the
project 100% static. If you want true one-click connect later, the smallest change is a free Cloudflare Worker that
does only the code→token exchange; the rest of the app stays as it is.

### Godot starters, shared kit and rounds

- **`engine/godot/kit/kit.gd`** — the shared helper library every Godot game preloads: materials, procedural props
  (box, sphere, cylinder, cone, gem, tank, ship, tree, rock, building, floor), sun/environment/camera helpers, HUD,
  start/win/lose screens and the bundled Arabic font loaded at runtime so no import step is needed.
- **`engine/godot/templates/`** — five complete, runnable Godot 4.3 projects: platformer, shooter, puzzle, racing and
  strategy. Each one is a real project (`project.godot`, `export_presets.cfg`, `scenes/main.tscn`, `scripts/kit.gd`,
  `scripts/main.gd`) that builds and runs on its own. The pipeline picks the closest one for the idea and hands it to
  the model as the starting point, so the model rewrites something that already works.
- The strategy starter carries the deeper mechanics: ore income, unit costs (tank / scout), fog of war that hides
  enemies outside the vision radius of any friendly unit, enemy waves with escalating count and speed, and a base to
  defend.
- **Rounds with rollback**: every successful build is saved as a round (its full file set plus the release link). The
  download panel lists the rounds; restoring one pushes that exact file set back to the repository and lets GitHub
  rebuild, so a bad round is one click away from being undone.

All five starters were checked locally with Godot 4.3 headless (`--import` then `--quit-after`, watching for
`SCRIPT ERROR`), which is the same check the Actions workflow runs before exporting.

### The desktop pipeline

1. The models write a **Godot 4.3 project** as text files: `project.godot`, `export_presets.cfg`, `scenes/main.tscn`,
   `scripts/main.gd` (plus any extra scripts). Everything is built in code, so there is no asset import step.
2. The site checks the project before uploading: required files, a valid `run/main_scene`, the export preset intact,
   Godot 4 syntax (no `yield`, no `KinematicBody`, no bare `onready`), balanced brackets, no tabs/spaces mixing, every
   `res://` reference present in the project.
3. It creates a repo on the visitor's account and pushes the project with
   `.github/workflows/export.yml`, which downloads Godot 4.3 + export templates, exports the Windows build and attaches
   `Game-Windows.zip` to a release. Free: public repos get unlimited standard Actions minutes.
4. The site watches the run through the GitHub API and hands back the download link. If the build fails, the failing
   step (and the error the workflow writes to a commit status) goes back to the coder for one repair commit, then the
   build runs again.
5. **Rounds**: a finished game can be extended without starting over — the next round sends the current project plus
   the change you ask for, commits it to the same repo, and Actions rebuilds. Each round is a saved commit, so the
   game grows part by part.

Verified end to end on a throwaway repo: the starter project imported, exported and published `Game-Windows.zip`
(29.3 MB) in about a minute and a half of Actions time.

### The engine, the templates and the assets (browser output)

A model writing a whole game from scratch every time is fragile. So the site ships a working engine and five working
starter games, and the model rewrites a starter instead of inventing a runtime:

- **`engine/gamekit.js`** — the runtime every game imports: renderer and fixed loop, keyboard + touch + gamepad input,
  four camera rigs, hand-written physics, particle bursts and camera shake, synthesised sound (WebAudio, no files),
  HUD and overlay screens, safe storage, math helpers. One import, no configuration.
- **`engine/templates/`** — five complete, playable starter games on that engine: platformer, shooter, puzzle, racing,
  strategy. The pipeline picks the closest one for the idea, hands it to the coder as the starting point, and the coder
  keeps its structure (start screen, playing flag, update loop, win/lose, restart) while replacing the content.
- **The asset library is procedural** — `GK.props` (box, sphere, crystal, coin, tree, rock, building, tank, ship,
  platform, ring, cloud), `GK.textures` (canvas-generated grid, noise, checker, gradient, metal, grass) and `GK.sfx`
  (synthesised beeps, coins, hits, explosions, engine). No external files, no licences, nothing to download, and the
  generated game never breaks because a CDN asset moved.
- **`engine/API.md`** is the engine reference injected into the coder's prompt, so the model uses the engine instead of
  rebuilding a renderer.
- **`engine/selftest.html`** runs every template for real in a sandbox and reports frames, canvas and errors. It is how
  the engine is checked after any change: open it and read the table.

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
executes it in a sandboxed iframe, collects runtime errors, checks that a canvas exists and the animation loop is
ticking, then **presses the game's own start button and keeps watching**, so a crash on "play" is caught and not just
the idle start screen. Only then is the game shown. Errors go back to the coder as text, so the repair is targeted.

For bigger builds (`scope: medium`) one extra depth pass runs after a clean build: the coder adds a mechanic, an enemy
type or a progression step, and the result is validated the same way. A pass that breaks the game is thrown away and
the working version is kept, so games grow part by part without ever shipping a broken one.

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
| `js/github.js` | Publishes a browser game to the visitor's own GitHub account |
| `js/godot.js` | The desktop pipeline: Godot prompts, project checks, publish, Actions polling, repair |
| `engine/godot/` | The Godot 4.3 starter project, its Windows export preset, the Arabic UI font and the export workflow |
| `engine/gamekit.js` | The runtime engine every generated game uses |
| `engine/templates/*` | Five working starter games, one per genre |
| `engine/API.md` | The engine reference handed to the coder model |
| `engine/selftest.html` | Runs every template for real and reports pass/fail |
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
- Generated games are arcade games by design (one file, under ~700 lines on top of the engine). The engine gives
  camera, controls, physics, effects and sound, so the model spends its budget on the game itself; the ceiling is
  still a browser game, not a AAA title.

## License

MIT — see [LICENSE](LICENSE).

---

## بالعربي

**Build Your Game** — موقع، مش برنامج. بتكتب فكرة لعبتك ووصفها، بتلزق مفتاح الـ API بتاعك (خانة واحدة لكل شركة،
مفيش أي إعدادات تانية)، والموقع بيختار الموديلات ويوزّع الأدوار لوحده: مصمم للقصة، مبرمج للكود، مراجع للفيزياء.
النتيجة لعبة Three.js كاملة بتشتغل في المتصفح، تلعبها، تحمّلها كملف HTML واحد، أو تنزّلها على حساب جيت هب بتاعك
بضغطة (بتلزق توكن بـ public_repo والموقع يعمل الريبو واللينك). لو اللعبة طلعت أخطاء وقت
التشغيل، الأخطاء بترجع للمبرمج والمنسّق بيصلّح لحد ما تشتغل.

- الموقع ستاتيك بالكامل، مفيش سيرفر ومفيش قاعدة بيانات ومفيش تسجيل.
- كل مفتاح بيتخزن في متصفحك، وبيتبعت للشركة صاحبة الموديل بس.
- تقدر تخلط موديلات من شركات مختلفة في نفس المشروع.
- فيه تجربة جاهزة بدون مفتاح من زرار «تجربة بدون مفتاح».

التشغيل محليًا: `python3 -m http.server 8080` وبعدين افتح `http://localhost:8080`.

## Accounts + cloud sync (optional, free)

The site works with no account: projects live in the browser. To turn accounts on
(sign in, see your projects, resume from any device, over days), use a free Supabase project:

1. Create a free project at [supabase.com](https://supabase.com) (free plan allows 2 active
   projects per organization).
2. Open **SQL Editor → New query**, paste `supabase/schema.sql`, and run it. That creates
   `public.byg_projects` with row-level security so each user only sees their own rows.
3. Open **Project settings → API**, copy **Project URL** and the **anon public** key into
   `js/config.js` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`), and redeploy.
4. Optional: **Authentication → Providers → Email** — turn off "Confirm email" if you want
   sign-up to log in immediately.

What it does: sign-up / sign-in by email and password, projects and rounds saved to the server
after each build and each round, pulled on sign-in so any device shows the same list. Keys stay
in the browser only; they are never uploaded. The anon key is public by design; row-level
security is what protects the data.

## Generated game art (optional)

Tick "Generate game graphics with AI" before a build and the studio draws four images with
the visitor's own key: a backdrop, a seamless ground texture, a player sprite and an enemy
sprite. It uses `gemini-3.1-flash-image` (falling back to `gemini-2.5-flash-image`) or, if only
OpenAI is connected, `gpt-image-1` (falling back to `dall-e-3`). No key of those two providers
means no images: the games keep their procedural art and nothing fails.

- Browser games get the images as `window.BYG_ART` data URLs; the code model is told the keys
  and to fall back to procedural drawing when one is missing.
- Godot projects get them as real files at `assets/gen/{backdrop,ground,player,foe}.png`, and the
  model is told to load them defensively (`ResourceLoader.exists`) so a missing texture never
  breaks the build.
- Images cost the visitor's own quota with their provider, never ours.

## One-click GitHub for every visitor (optional)

Visitors can sign in with their own GitHub account in one click, and the game they build is
published to their own repositories — no token to paste. This runs on the same free Supabase
project as the accounts:

1. On GitHub: **Settings → Developer settings → OAuth Apps → New OAuth App**.
   Homepage: your site URL. Authorization callback URL:
   `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Copy the Client ID, generate a Client secret.
3. In Supabase: **Authentication → Sign In / Providers → GitHub**, switch it on, paste the
   Client ID and secret, save.
4. In Supabase: **Authentication → URL Configuration**, set the Site URL to your site and add
   your site URL to the Redirect URLs (e.g. `https://you.github.io/build-your-game/**`).

The site then requests the `public_repo` scope, so a visitor can create and push to public
repositories on their own account. Supabase returns their GitHub token as `provider_token`
with the session; the publish step uses it when no token is pasted. The pasted-token path
still works for anyone who prefers it.
