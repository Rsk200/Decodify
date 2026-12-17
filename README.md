<div align="center">

# Decodify — The Five Guardians
### *Rise of the Lost Kingdom*

<p>
  <a href="https://rsk200.github.io/Decodify/">
    <img src="https://img.shields.io/badge/%E2%96%B6%20PLAY%20LIVE%20NOW-rsk200.github.io%2FDecodify-5ee7ff?style=for-the-badge&labelColor=141228" alt="Play Live on GitHub Pages" />
  </a>
  <a href="https://github.com/Rsk200/Decodify/actions/workflows/deploy.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/Rsk200/Decodify/deploy.yml?branch=main&style=for-the-badge&label=SUBMISSION%20GATE%20%2B%20DEPLOY&labelColor=141228" alt="CI & Pages Deploy" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Phaser-3.90-ffd36b?style=flat-square&labelColor=141228" alt="Phaser 3.90" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3fa9ff?style=flat-square&labelColor=141228" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/Vite-8.4-bfefff?style=flat-square&labelColor=141228" alt="Vite 8.4" />
  <img src="https://img.shields.io/badge/Unit%20Tests-56%20Passing-3ddc97?style=flat-square&labelColor=141228" alt="56 Unit Tests Passing" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-ff7a2f?style=flat-square&labelColor=141228" alt="MIT License" /></a>
</p>

<p>
  <a href="https://rsk200.github.io/Decodify/"><b>Live Game</b></a> ·
  <a href="#visual-showcase"><b>Screenshots</b></a> ·
  <a href="#project-highlights"><b>Highlights</b></a> ·
  <a href="#the-four-playable-guardians--the-fifth-seat"><b>Guardians</b></a> ·
  <a href="#chapter-one--five-realms--final-boss"><b>5 Realms & Boss</b></a> ·
  <a href="#controls-keyboard-touch--gamepad"><b>Controls</b></a> ·
  <a href="#strict-mvc-architecture--extensibility"><b>Architecture</b></a> ·
  <a href="#team--contributors"><b>Team</b></a>
</p>

<br />

<a href="https://rsk200.github.io/Decodify/">
  <img src="docs/screenshots/title.png" width="88%" alt="Decodify — The Five Guardians Title Screen" />
</a>

<p><i>Click the banner above or open <a href="https://rsk200.github.io/Decodify/"><b>rsk200.github.io/Decodify</b></a> to play directly in your browser.</i></p>

</div>

---

> [!TIP]
> **Instant Judge Mode:** Press <kbd>Enter</kbd> on the Title Screen, then press <kbd>U</kbd> on the World Map (or click the Judge badge) to unlock **all 5 Chapter One stages**, **all 4 playable Guardians**, and **Crystal Dash** immediately. Press <kbd>Ctrl</kbd>+<kbd>U</kbd> anytime to restore normal save progression.

**Decodify — The Five Guardians: Rise of the Lost Kingdom** is an atmospheric 2D elemental action-platformer built for the **Decode December Online Preliminary Hackathon**. Long ago, five Guardians shared the **Crystal Core**—Water, Ice, Fire, Crystal, and Shadow—until **Umbra** shattered the Core and crowned himself the Dark King. Guide **Arin** across five handcrafted realms, rescue **Aqua**, **Frost**, and **Ember**, master each Guardian's distinct physics and elemental abilities, rally with **Pip** the adaptive crystal companion, and awaken the betrayed fifth seat in a three-phase final boss battle.

---

## Visual Showcase

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/title.png" alt="Title Screen" /><br />
      <b>Title Screen &amp; Four Guardians</b><br />
      <sub>Painted key art, original theme music &amp; quick keyboard/gamepad navigation</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/prologue.png" alt="Story Prologue" /><br />
      <b>Elder Lumen Illustrated Prologue</b><br />
      <sub>5 painted tableaux with typewriter narration &amp; radial hold-to-skip</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/world-map.png" alt="Kingdom World Map" /><br />
      <b>Kingdom World Map (<kbd>U</kbd> Judge Mode)</b><br />
      <sub>Five painted realms that regain their light, stage ranks, Guardian switcher &amp; Chapter Two fog teaser</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/level1-forest.png" alt="Forgotten Forest Gameplay" /><br />
      <b>Stage <code>1-1</code>: The Forgotten Forest</b><br />
      <sub>Multi-layer biome scenery, reactive portrait HUD, checkpoint pips &amp; Pip companion</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/boss-umbra.png" alt="Boss Umbra Fight" /><br />
      <b>Stage <code>1-5</code>: 3-Phase Boss — Umbra, the Dark King</b><br />
      <sub>Sword combat, deflectable orbs, shockwaves &amp; <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Guardian Call assists</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/reunion-ending.png" alt="Reunion Ending" /><br />
      <b>Reunion Cinematic — Restoring the Crystal Core</b><br />
      <sub>Four elemental beams restore the Core before the Chapter Two cliffhanger</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/level3-aqueduct.png" alt="Sunken Aqueduct Gameplay" /><br />
      <b>Stage <code>1-3</code>: Sunken Aqueduct</b><br />
      <sub>Aqua strikes between a Fallen Sentinel, a Wraith and spitting scale-fish</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/level4-citadel.png" alt="Frozen Citadel Gameplay" /><br />
      <b>Stage <code>1-4</code>: Frozen Citadel</b><br />
      <sub>Frost crosses ice floors and freezable waterfalls under the aurora</sub>
    </td>
  </tr>
</table>

---

## Project Highlights

| Pillar | What We Built |
| :--- | :--- |
| **Game Identity** | Preserved **Decodify** across the Title Screen, browser `<title>`, `package.json`, and documentation while expanding the universe into *The Five Guardians* |
| **End-to-End Flow** | Complete playable arc: Boot → Prologue → World Map → Stages `1-1` to `1-5` → 3-Phase Final Boss → Reunion Ending → Credits |
| **5 Handcrafted Realms** | 5 original stages (116 to 120 tiles long) with painted parallax scenery, 3 Checkpoint Shrines each, combat arenas, secret rooms, and validated gap reachability |
| **4 Playable Guardians** | Distinct movement physics & abilities per hero, a shared sword combo with projectile deflection, element-reactive puzzles, 4 enemy types, **Pip** adaptive 3-tier hints, and **Boss Umbra** |
| **Craft, Art & Audio** | HD hand-coded characters with 40-pose animation sheets, five painted realms rendered at up to 1080p, original arranged music & layered SFX (dialogue ducking, <kbd>M</kbd> mute), combo meter, stage ranks & hit-stop |
| **Adaptive AI (`+15%`)** | Non-blocking `AiController` over `src/ai/client.ts` with `1.5–2.5 s` timeouts, content guard, caching, rate-limiting, and **instant zero-error offline fallback** |
| **Verified Engineering** | `npm run check` passes locally and in GitHub Actions: 5 valid levels, strict `tsc --noEmit`, 56 unit tests, and clean `dist/` build (plus 7 Playwright E2E scenarios via `npm run test:e2e`) |

---

## Team & Contributors

<div align="center">
<table>
  <tr>
    <td align="center" width="260">
      <a href="https://github.com/Rsk200">
        <img src="https://github.com/Rsk200.png?size=120" width="96" alt="Rabbi Sadnan Khan" /><br />
        <b>Rabbi Sadnan Khan</b>
      </a><br />
      <a href="https://github.com/Rsk200"><code>@Rsk200</code></a><br />
      <sub><b>Architecture · Core Systems · QA</b></sub><br />
      <sub>Strict MVC Models, Save v2 Migration, Verification &amp; CI/CD</sub>
    </td>
    <td align="center" width="260">
      <a href="https://github.com/Talha01-cyber">
        <img src="https://github.com/Talha01-cyber.png?size=120" width="96" alt="Mohammad Talha" /><br />
        <b>Mohammad Talha</b>
      </a><br />
      <a href="https://github.com/Talha01-cyber"><code>@Talha01-cyber</code></a><br />
      <sub><b>Level Design · Pixel Art · Mechanics · Boss</b></sub><br />
      <sub>5 Realms, Guardian Abilities, Biome Scenery &amp; 3-Phase Umbra</sub>
    </td>
    <td align="center" width="260">
      <a href="https://github.com/sojunrakib">
        <img src="https://github.com/sojunrakib.png?size=120" width="96" alt="Rakibul Hasan" /><br />
        <b>Rakibul Hasan</b>
      </a><br />
      <a href="https://github.com/sojunrakib"><code>@sojunrakib</code></a><br />
      <sub><b>UI/UX · Narrative · Web Audio · AI</b></sub><br />
      <sub>Design System, Story Canon, Synth Engine &amp; Pip AI Hints</sub>
    </td>
  </tr>
</table>
</div>

---

## The Four Playable Guardians (& The Fifth Seat)

Every Guardian runs on a shared **11-state FSM controller** (`Idle`, `Run`, `Jump`, `Fall`, `Land`, `Dash`, `Ability`, `Hurt`, `Dead`, `Respawn`, `Cutscene`) driven purely by typed data in `src/models/characters.ts`. World mechanisms implement the `ElementReactive` contract—hitting an object with the wrong element gives immediate visual fizzle and audio feedback so puzzles read clearly without guesswork.

| Guardian | Movement Identity | Primary (<kbd>E</kbd>) | Secondary (<kbd>Q</kbd>) | Dash (<kbd>Shift</kbd>) | Reactive World Interactions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Arin** *(Crystal)* | Crisp air control, balanced jump arc | — | — | **Crystal Dash** *(8-way, i-frames, mid-L2 Shrine)* | Recharges mid-air on `crystal.node`; activates `crystal.bridge` & resonance seals |
| **Aqua** *(Water)* | Floaty jump (`0.84×` gravity), **full underwater swim** | **Tide Pulse** *(raises/lowers basins)* | **Bubble Shield** *(absorbs 1 hit + buoyant lift)* | **Water Glide** | Floods `water.volume` via `water.valve`, floats `platform.floating`, douses `hazard.firepot` |
| **Frost** *(Ice)* | Skate momentum on ice, **wall-cling & wall-jump** | **Freeze Ray** *(3 s solid freeze)* | **Ice Block** *(up to 2 temp platforms, 4 s melt)* | **Ice Slide** | Freezes `waterfall.freezable`, `hazard.saw`, and patrol enemies into solid stepping platforms |
| **Ember** *(Fire)* | Fastest run (`298 px/s`), heavy fast-fall | **Fire Blast** *(fireball projectile)* | **Heat Aura** *(3.5 s lava-crust walk)* | **Flame Dash** | Shatters `wall.obsidian`, ignites `brazier.switch`, crosses `lava.crust`, clears `barrier.ash` |

---

### Arin's three forms

Arin is not quite human: a hooded wanderer whose body changes as the story grants new power.

1. **Wanderer** (`1-1`): cloak, leather and a borrowed blade.
2. **Shardbound** (after the Crystal Shrine in `1-2`): crystal armour grows where the shard took hold, and **Crystal Dash** unlocks.
3. **Crystal Guardian** (Umbra's final phase): wings and crown of living crystal, the fifth seat awakened.

## Combat, Combos & Ranks

- **Strike** works for every Guardian and tints to their element. A second press chains into a heavier blow.
- **Deflect** Umbra's orbs and spitter darts with a well-timed strike. A returned orb opens Umbra's guard.
- **Combo:** each hit, stomp or deflect within 2.8 s extends the chain, up to a ×4 score multiplier. Taking damage ends it.
- **Ranks:** each stage is graded S, A, B or C from crystals, falls, time, the secret shard and best combo. Ranks appear on the World Map.

| Enemy | Behaviour | How to beat it |
| :--- | :--- | :--- |
| **Husk** (`enemy.walker`) | Patrols ledges | Strike or stomp |
| **Scale-fish** (`enemy.spitter`) | Spits darts | Bubble Shield, or deflect the dart back |
| **Wraith** (`enemy.wraith`) | Flashes red, then swoops | Cut it mid-swoop for a one-hit kill |
| **Fallen Sentinel** (`enemy.sentinel`) | Shield blocks every frontal cut | Strike from behind, after its spear thrust, or melt the shield with fire |

---

## Chapter One — Five Realms & Final Boss

| Stage | Realm | Lead Guardian | Signature Mechanics & Story Beat |
| :---: | :--- | :---: | :--- |
| **`1-1`** | **The Forgotten Forest** | **Arin** | Variable jump height, stomp chains, moving lifts, and a crumbling vine-bridge sprint to claim the First Core Shard |
| **`1-2`** | **Crystal Caverns** | **Arin** | Telegraphed falling stalactites (`420 ms` dust shake), **Crystal Dash** awakening shrine, fake-wall secret room, and shattering **Aqua's** prism prison |
| **`1-3`** | **Sunken Aqueduct** | **Aqua** | Underwater swimming, Tide Pulse basin puzzles, Bubble Shield vs. spitting scale-fish, raft/sluice coordination, and thawing **Frost** |
| **`1-4`** | **Frozen Citadel** | **Frost** | Slick ice momentum, wall-jumping shafts, freezing waterfalls & moving saws mid-arc as platforms, blizzard wind gusts, and freeing **Ember** |
| **`1-5`** | **The King's Inferno** | **Ember → Arin** | Obsidian walls, forge braziers, Heat Aura lava crusts, rising lava escape, and **3-Phase Boss: Umbra, the Dark King** (<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Guardian Calls + Reunion Ending) |

---

## Controls (Keyboard, Touch & Gamepad)

All menus and gameplay support **Keyboard**, **Mouse**, **Touch**, and **HTML5 Gamepads**, with live **Key Rebinding** and control sensitivity settings persisted in **Settings**.

| Action | Keyboard (Default) | Gamepad | Notes |
| :--- | :--- | :--- | :--- |
| **Move / Swim** | <kbd>A</kbd> <kbd>D</kbd> or <kbd>←</kbd> <kbd>→</kbd> (<kbd>W</kbd> <kbd>S</kbd> swim) | Left Stick / D-Pad | Rebindable in Settings |
| **Jump / Confirm** | <kbd>Space</kbd> <kbd>W</kbd> <kbd>Z</kbd> <kbd>↑</kbd> (<kbd>Enter</kbd> in menus) | `A` / Cross | Variable jump height; wall-jump with Frost |
| **Strike** | <kbd>F</kbd> <kbd>X</kbd> or <kbd>L</kbd> | `B` / `LB` | Press twice for the heavy finisher; also deflects enemy projectiles |
| **Primary Ability** | <kbd>E</kbd> or <kbd>J</kbd> | `X` / Square | Tide Pulse / Freeze Ray / Fire Blast |
| **Secondary Ability** | <kbd>Q</kbd> or <kbd>K</kbd> | `Y` / Triangle | Bubble Shield / Ice Block / Heat Aura |
| **Elemental Dash** | <kbd>Shift</kbd> or <kbd>C</kbd> | `RB` / `RT` | Crystal Dash, Water Glide, Ice Slide, Flame Dash |
| **Switch Guardian** | <kbd>Tab</kbd> (<kbd>C</kbd> on World Map) | — | Cycles unlocked Guardians |
| **Boss Guardian Call** | <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> *(Phase 3 Boss)* | — | Summons Aqua (<kbd>1</kbd>), Frost (<kbd>2</kbd>), Ember (<kbd>3</kbd>) assists |
| **After a Death** | <kbd>Enter</kbd>/<kbd>C</kbd> checkpoint · <kbd>R</kbd> stage · <kbd>Esc</kbd> map | `A` / `Y` / `B` | Prompted on death (or auto-pick in Settings → *On Death*) |
| **Dismiss Pip Hint** | <kbd>H</kbd> | — | Closes active corner hint bubble |
| **Skip Cutscene** | Hold <kbd>Esc</kbd> (`0.6 s`) or click `Skip »` | — | Never skips saves or character unlocks |
| **Pause / Settings** | <kbd>Esc</kbd> or <kbd>P</kbd> | `Start` | Resume, Restart Checkpoint, Settings, World Map |
| **Restart Checkpoint** | <kbd>R</kbd> *(press <kbd>R</kbd> twice on Title to reset save)* | — | Respawns at last lit Checkpoint Shrine |
| **Mute Audio** | <kbd>M</kbd> | — | Persisted across reloads |
| **Live Physics Panel** | <kbd>~</kbd> | — | Live-tune gravity, apex hang, coyote time & corner nudge |
| **Judge Mode ON / OFF** | <kbd>U</kbd> / <kbd>Ctrl</kbd>+<kbd>U</kbd> *(on World Map)* | — | Unlocks all stages & Guardians / restores personal save |

---

## Lives, Damage Rules, Checkpoints & Pip's Hint Director

- **Lives & Heart Crystals:** Stages start at **3 Hearts**. Collecting a **Heart Crystal** (`pickup.heart`) grants **+1 Heart** up to a **cap of 5**; at 5 Hearts, overflow converts into **+10 Crystals** (`"Max lives (5)"` toast).
- **Checkpoints (`<= 3` per stage):** Lighting a **Checkpoint Shrine** (`checkpoint.shrine`) fills a HUD pip (`◇ → ◆`) and records safe respawn coordinates while **keeping collected crystals banked (no re-grind)**.
- **Pip's Adaptive Hint Director (`src/controllers/HintDirectorController.ts`):** After **2 deaths** or **90 s** stuck in a section (`45 s` cooldown, no consecutive duplicates, toggleable in Settings), Pip escalates from **Tier 1 (Nudge)** → **Tier 2 (Direction)** → **Tier 3 (Show — Pip flies directly to pulse the target puzzle object)**.

| Severity | Hazard Examples | Telegraph | Gameplay Effect |
| :--- | :--- | :---: | :--- |
| **Lethal** | Bottomless pits, molten `lava.pool`, `spike` beds | Static / `300 ms` | Lose `1` Heart → safe respawn prompt at last lit Checkpoint (`1.0 s` i-frames) |
| **Hit** | Husks, wraiths, sentinels, `enemy.spitter` darts, `stalactite.falling`, `hazard.saw`, `hazard.firepot`, bare `lava.crust`, Umbra blades | `260–420 ms` | Absorbed by **Bubble Shield**, or `-1` Heart in-place with knockback, `60 ms` hit-stop & `1.2 s` flicker i-frames |
| **Soft** | `current.channel`, `hazard.blizzard` wind gusts | `>= 450 ms` | Velocity push only — never deducts Hearts |

---

## Optional AI Integration & Mandatory Offline Fallback

> [!IMPORTANT]
> **100% Offline-Safe on GitHub Pages & Judge Machines:** When deployed statically or run without `.env.local`, `AiController` detects that no LLM gateway is configured and serves local authored hints and dialogue **instantly with zero failed network calls and zero console errors**.

Built strictly atop `src/ai/client.ts` (`ask`) via `src/controllers/AiController.ts`:
- **Zero leaked secrets:** Uses `/llm/v1` (proxied by Vite during dev to `FREELLMAPI_URL` in `.env.local`, never committed). Copy `.env.example` to `.env.local` to test live OpenAI-compatible responses locally.
- **Non-blocking & guarded:** Enforces strict `1.5–2.5 s` timeouts, strips/rejects markdown, URLs, profanity, or lines `> 120` chars, caches in memory + `sessionStorage`, and rate-limits to `1 request / 10 s`.

---

## Strict MVC Architecture & Extensibility

```mermaid
flowchart LR
  M["Models (src/models/)\nPure TS · Zero Phaser\nCharacters · Tuning · Lives\nCheckpoints · Hints · Save v2"]
  C["Controllers (src/controllers/)\nAiController · HintDirector (Pip)\nInputManager · Scene Orchestration"]
  V["Views (src/views/ & src/scenes/)\nUI Theme & Widgets · 13 Scenes\nPainted HD Art · WebAudio Synth"]
  R["Routes (src/routes/)\nSceneRouter\nLocked <=350ms Wipes"]

  R --> C
  C --> M
  C --> V
  V -. "User Events / Intents" .-> C
```

```text
src/
├── models/        Pure TypeScript (zero Phaser imports): characters, tuning, lifeModel,
│                  hazards, checkpointModel, hints, dialogue, saveModel (v1 -> v2 migration)
├── controllers/   AiController, HintDirectorController (Pip), FSM & ability orchestration
├── routes/        SceneRouter (locked <=350 ms crystal-shard, iris & fade transitions)
├── views/
│   ├── ui/        Design tokens (theme.ts) + Panel, DialogueBox, HeartBar, AbilitySlot,
│   │              CheckpointPips, HintBubble, BossHealthBar
│   └── audio/     Zero-dependency Web Audio procedural music & per-Guardian SFX engine
├── art/           Canvas painters for every character, prop and realm (npm run art:bake)
├── entities/      11-state Player FSM, ElementReactive puzzle props, 3-phase UmbraBoss
├── levels/        worlds.ts + world1/1-1.json .. 1-5.json
└── scenes/        Boot, StoryIntro, Title, LevelSelect (World Map), Settings, Game,
                   Hud, UnlockSequence, Pause, Result, Ending, Credits
```

---

## Quickstart & Verification

Requires **Node.js 22.12+ LTS** (`node -v`).

```bash
git clone https://github.com/Rsk200/Decodify.git
cd Decodify
npm install
npm run dev
```

*(On Windows PowerShell with script execution restricted, use `npm.cmd install` and `npm.cmd run dev`.)*  
Open `http://localhost:5173/` and press <kbd>Enter</kbd> twice to jump straight into Stage `1-1`, or press <kbd>U</kbd> on the World Map to unlock everything.

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server + `/llm` proxy on `http://localhost:5173/` |
| `npm run validate` | Validate all 5 levels (grid bounds, safe checkpoints `<= 3`, gap reachability) |
| `npm run typecheck` | Strict `tsc --noEmit` check across all modules |
| `npm test` | Run all 11 Vitest unit test suites (56 tests) |
| `npm run test:e2e` | Run all 7 Playwright Chromium end-to-end scenarios |
| `npm run art:bake` | Repaint `src/art/` into `public/art/*.webp` (only after editing painters) |
| `npm run build` | Build production static bundle into `dist/` |
| **`npm run check`** | **Full submission gate:** `Decodify` identity + secret scan + `validate` + `typecheck` + `test` + `build` |

---

## Credits & License

- **Starter Kit Baseline:** Forkship / Decode December Hackathon (`Decodify_Starter`), including `public/assets/demo-*.png` reference sheets.
- **Art & Audio:** original work. Characters, realms, props and effects are painted by our own canvas code in `src/art/` and baked to `public/art/`. Music (`src/views/audio/score.ts`) and SFX are synthesized with the Web Audio API.
- **Fonts:** [Cinzel](https://fonts.google.com/specimen/Cinzel) by Natanael Gama and [Rajdhani](https://fonts.google.com/specimen/Rajdhani) by Indian Type Foundry, both under the SIL Open Font License 1.1 (licence texts in `public/fonts/`).
- Full asset & audio attribution in [docs/CREDITS.md](docs/CREDITS.md). Released under the [MIT License](LICENSE).
