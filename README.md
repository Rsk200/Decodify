# Decodify — The Five Guardians: Rise of the Lost Kingdom

[![Play Live on GitHub Pages](https://img.shields.io/badge/%E2%96%B6_PLAY_LIVE_GAME-rsk200.github.io%2FDecodify-5ee7ff?style=for-the-badge&labelColor=141228)](https://rsk200.github.io/Decodify/)
[![Submission Gate & Pages Deploy](https://img.shields.io/github/actions/workflow/status/Rsk200/Decodify/deploy.yml?branch=main&style=for-the-badge&label=npm%20run%20check%20%2B%20Deploy&labelColor=141228)](https://github.com/Rsk200/Decodify/actions/workflows/deploy.yml)
[![Phaser 3.90](https://img.shields.io/badge/Phaser-3.90-ffd36b?style=for-the-badge&labelColor=141228)](https://phaser.io/)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3fa9ff?style=for-the-badge&labelColor=141228)](https://www.typescriptlang.org/)

> **Live Playable Build:** **[https://rsk200.github.io/Decodify/](https://rsk200.github.io/Decodify/)**  
> **For Judges:** Press **`Enter`** on the Title Screen, then press **`U`** on the World Map to activate **Judge Mode**—unlocking all **5 Chapter One stages**, all **4 playable Guardians**, and **Crystal Dash** immediately!

**Decodify — The Five Guardians: Rise of the Lost Kingdom** is an atmospheric 2D elemental action-platformer built for the **Decode December Online Preliminary Hackathon**. Long ago, five Guardians shared the **Crystal Core**—Water, Ice, Fire, Crystal, and Shadow—until **Umbra** shattered the Core and crowned himself the Dark King. Guide **Arin** across five handcrafted realms, rescue **Aqua**, **Frost**, and **Ember**, master each Guardian's distinct physics and elemental abilities, rally with **Pip** the adaptive crystal companion, and awaken the betrayed fifth seat in a three-phase final boss battle.

---

## Gameplay Screenshots

| Title Screen & Four Guardians | Elder Lumen Illustrated Prologue |
| :---: | :---: |
| ![Title Screen](docs/screenshots/title.png) | ![Story Prologue](docs/screenshots/prologue.png) |
| **Kingdom World Map (`U` Judge Mode + Ch. 2 Fog)** | **Stage `1-1`: The Forgotten Forest (Arin)** |
| ![World Map](docs/screenshots/world-map.png) | ![Forgotten Forest](docs/screenshots/level1-forest.png) |
| **Stage `1-5`: 3-Phase Boss Umbra, the Dark King** | **Reunion Cinematic — Restoring the Crystal Core** |
| ![Umbra Boss Fight](docs/screenshots/boss-umbra.png) | ![Reunion Ending](docs/screenshots/reunion-ending.png) |

---

## Hackathon Deliverables & Requirements Matrix (`R1`–`R7` + Bonus Track)

| Req | Official Requirement | How Our Build Satisfies It |
| :---: | :--- | :--- |
| **R1** | **Keep the Name: `Decodify`** | Preserved across Title Screen (`DECODIFY`), browser `<title>`, `package.json`, and top `README.md` heading |
| **R2** | **Playable End-to-End Build** | Boot → Prologue → World Map → Stages `1-1`..`1-5` → 3-Phase Boss → Reunion Ending → Ch. 2 Teaser → Credits (5/5 Playwright E2E tests green, zero console errors) |
| **R3** | **New / Expanded Levels (`>= 2`)** | **5 complete *kishōtenketsu* levels** (`1-1` through `1-5`), each validated for safe checkpoints (`<= 3`) & jump/ability gap reachability |
| **R4** | **Custom Mechanics & Entities** | **4 playable Guardians** (11-state FSM), **`ElementReactive` puzzle ecosystem** (18 custom entity types), **Pip Adaptive Hint Director**, and **3-phase Boss Umbra** |
| **R5** | **Polish, Audio & Feedback** | Tokenized UI Design System, 100% procedural WebAudio music loops & per-Guardian SFX (`-6 dB` dialogue ducking, `M` mute), 4-layer parallax, hit-stop, corner correction, apex hang |
| **R6** | **Complete README Summary** | Full levels, mechanics, controls, damage/checkpoint rules, offline AI proof, Strict MVC architecture, and credits documented below |
| **R7** | **Clean Repo & Passing `npm run check`** | Exits `0` locally and in GitHub Actions CI (`5 levels valid`, `44/44 unit tests`, `5/5 E2E tests`, zero secrets, clean static `dist/`) |
| **Bonus** | **Optional AI Integration (`+15%`)** | Non-blocking `AiController` over `src/ai/client.ts` (`ask`) with `1.5–2.5 s` timeout, content guard, caching, rate-limiting, `✦` badge, and **instant zero-error offline fallback** |

---

## Team & Contributors

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/Rsk200">
        <img src="https://github.com/Rsk200.png?size=96" width="84" alt="Rabbi Sadnan Khan"/><br/>
        <b>Rabbi Sadnan Khan</b><br/>
        <sub>@Rsk200</sub>
      </a><br/>
      <sub>Architecture · Core Systems · QA</sub>
    </td>
    <td align="center">
      <a href="https://github.com/Talha01-cyber">
        <img src="https://github.com/Talha01-cyber.png?size=96" width="84" alt="Mohammad Talha"/><br/>
        <b>Mohammad Talha</b><br/>
        <sub>@Talha01-cyber</sub>
      </a><br/>
      <sub>Level Design · Guardian Mechanics · Boss</sub>
    </td>
    <td align="center">
      <a href="https://github.com/sojunrakib">
        <img src="https://github.com/sojunrakib.png?size=96" width="84" alt="Rakibul Hasan"/><br/>
        <b>Rakibul Hasan</b><br/>
        <sub>@sojunrakib</sub>
      </a><br/>
      <sub>UI/UX Design · Narrative · Art/Audio · AI</sub>
    </td>
  </tr>
</table>

---

## Quickstart (Local Development)

Requires **Node.js 22.12+ LTS** (`node -v`).

```bash
git clone https://github.com/Rsk200/Decodify.git
cd Decodify
npm install
npm run dev
```

*(On Windows PowerShell with script execution restricted, run `npm.cmd install` and `npm.cmd run dev`.)*  
Open `http://localhost:5173/` and press **`Enter` twice** to jump directly into Stage `1-1`, or press **`U`** on the World Map to unlock all stages and Guardians immediately.

---

## Controls (Keyboard, Touch & Gamepad)

All menus and gameplay support Keyboard, Mouse, Touch, and Standard HTML5 Gamepads, with live **Key Rebinding** persisted in **Settings**.

| Action | Keyboard (Default) | Gamepad | Notes |
| :--- | :--- | :--- | :--- |
| **Move / Swim** | `A` / `D` or `←` / `→` (`W`/`S` swim) | Left Stick / D-Pad | Rebindable in Settings |
| **Jump / Confirm** | `Space`, `W`, `Z`, or `↑` (`Enter` in menus) | `A` / Cross | Variable jump height; wall-jump with Frost |
| **Primary Ability** | `E` (or `J`) | `X` / Square | Tide Pulse / Freeze Ray / Fire Blast |
| **Secondary Ability** | `Q` (or `K`) | `Y` / Triangle (`B` back) | Bubble Shield / Ice Block / Heat Aura |
| **Elemental Dash** | `Shift` (or `C`) | `RB` / `RT` | 8-way Crystal Dash, Water Glide, Ice Slide, Flame Dash |
| **Switch Guardian** | `Tab` (or `C` on World Map) | — | Cycles unlocked Guardians |
| **Boss Guardian Call** | `1`, `2`, `3` (Phase 3 Boss) | — | Calls Aqua (`1`), Frost (`2`), Ember (`3`) assists |
| **Dismiss Pip Hint** | `H` | — | Closes active corner hint bubble |
| **Skip Cutscene** | Hold `Esc` (`0.6 s`) or click `Skip »` | — | Never skips saves or character unlocks |
| **Mute Audio** | `M` | — | Persisted across reloads |
| **Pause / Settings** | `Esc` or `P` | `Start` | Resume, Restart Checkpoint, Settings, World Map |
| **Restart Checkpoint** | `R` (press `R` twice on Title to erase save) | — | Respawns at last lit Checkpoint Shrine |
| **Live Physics Panel** | `~` (backtick) | — | Live-edit gravity, apex hang, coyote, corner nudge |
| **Judge Unlock All** | `U` (on World Map) | — | Unlocks all stages, Guardians, and abilities |

---

## The Four Playable Guardians (& The Fifth Seat)

Every Guardian runs on a shared **11-state FSM controller** (`Idle`, `Run`, `Jump`, `Fall`, `Land`, `Dash`, `Ability`, `Hurt`, `Dead`, `Respawn`, `Cutscene`) configured purely by data in `src/models/characters.ts`, interacting with level mechanisms via the `ElementReactive` contract (wrong element = unmistakable fizzle puff & clink SFX).

| Guardian | Movement Identity | Primary (`E`) | Secondary (`Q`) | Dash (`Shift`) | Reactive World Interactions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Arin** *(Crystal)* | Crisp air control, balanced jump | — | — | **Crystal Dash** *(8-way, i-frames, mid-L2 Shrine)* | Recharges mid-air on `crystal.node`; triggers `crystal.bridge` & resonance seals |
| **Aqua** *(Water)* | Floaty jump (`0.84×` gravity), **swims** in water | **Tide Pulse** *(raises/lowers basins)* | **Bubble Shield** *(blocks 1 hit, buoyant lift)* | **Water Glide** | Floods `water.volume` via `water.valve`, floats `platform.floating`, douses `hazard.firepot` |
| **Frost** *(Ice)* | Skate momentum on ice, **wall-cling & wall-jump** | **Freeze Ray** *(3 s solid freeze)* | **Ice Block** *(max 2 temp platforms, 4 s melt)* | **Ice Slide** | Freezes `waterfall.freezable`, `hazard.saw`, and enemies into solid stepping platforms |
| **Ember** *(Fire)* | Fast run (`298 px/s`), heavy fast-fall | **Fire Blast** *(fireball projectile)* | **Heat Aura** *(3.5 s lava-crust walk)* | **Flame Dash** | Shatters `wall.obsidian`, lights `brazier.switch`, crosses `lava.crust`, burns `barrier.ash` |

---

## Chapter One — Five Realms & Final Boss

1. **`1-1` — The Forgotten Forest** *(Arin · Easy)*: Teaches variable jump, stomp chains, moving lifts, and ends with a crumbling vine-bridge sprint to the First Core Shard.
2. **`1-2` — Crystal Caverns** *(Arin · Easy→Moderate)*: Introduces telegraphed falling stalactites (`420 ms` dust shake), awakens **Crystal Dash**, hides a fake-wall secret room, and shatters **Aqua's** prism prison via 3 resonance crystals.
3. **`1-3` — Sunken Aqueduct** *(Aqua · Moderate)*: Combines swimming, Tide Pulse water-level puzzles, Bubble Shield against spitting scale-fish, a raise-raft / lower-sluice twist, and thaws **Frost**.
4. **`1-4` — Frozen Citadel** *(Frost · Moderate→Hard)*: Features slick ice floors, wall-clinging, freezing waterfalls and moving saws mid-arc as platforms, Ice Block bridging, telegraphed blizzard gusts, and frees **Ember**.
5. **`1-5` — The King's Inferno** *(Ember → Arin · Hard + 3-Phase Boss)*: Combines obsidian shattering, forge braziers, Heat Aura lava crusts, Flame Dash ash barriers, rising lava, and **Boss: Umbra, the Dark King** (3 phases + `[1]`/`[2]`/`[3]` Guardian Call assists + Arin's Crystal Guardian awakening finisher → Reunion Ending & Chapter Two Fog Teaser).

---

## Lives, Damage Table, Checkpoints & Pip's Adaptive Hint Director

- **Lives & Heart Crystals:** Every stage starts at **3 Hearts**. Collecting a **Heart Crystal** (`pickup.heart`) adds **+1 Heart** up to a **cap of 5**; at 5 Hearts, overflow converts into **+10 Crystals** (`"Max lives (5)"` toast).
- **Checkpoints (`<= 3` per stage):** Lighting a **Checkpoint Shrine** (`checkpoint.shrine`) fills a HUD pip (`◇ → ◆`) and saves safe respawn coordinates while **keeping collected crystals collected (no re-grind)**.

| Severity | Examples | Telegraph | Gameplay Effect |
| :--- | :--- | :--- | :--- |
| **Lethal** | Bottomless pits, molten `lava.pool`, `spike` beds | Static / `300 ms` | Lose `1` Heart → safe respawn at last lit Checkpoint (`1.0 s` i-frames) |
| **Hit** | Patrol walkers, `enemy.spitter` darts, `stalactite.falling`, `hazard.saw`, `hazard.firepot`, bare `lava.crust`, Umbra blades | `>= 260–420 ms` | Blocked by **Bubble Shield**, or lose `1` Heart in-place with knockback, `60 ms` hit-stop & `1.2 s` flicker i-frames |
| **Soft** | `current.channel`, `hazard.blizzard` wind gusts | `>= 450 ms` | Velocity push only — never deducts Hearts |

- **Pip's Adaptive Hint Director (`src/controllers/HintDirectorController.ts`):** After **2 deaths** or **90 s** without section progress (`45 s` cooldown, no consecutive repeats, toggleable in Settings), Pip escalates across **Tier 1 (Nudge)** → **Tier 2 (Direction)** → **Tier 3 (Show — Pip flies over and pulses the target mechanism)**.

---

## Optional AI Integration & Mandatory Offline Fallback

Built strictly atop `src/ai/client.ts` (`ask`) via `src/controllers/AiController.ts`:
- **Zero leaked secrets:** Uses `/llm/v1` (proxied by Vite to `FREELLMAPI_URL` in `.env.local`, never committed). Copy `.env.example` to `.env.local` to enable live LLM responses locally.
- **Non-blocking & validated:** Enforces a strict `1.5–2.5 s` timeout, rejects markdown/URLs/overlong text (`> 120` chars), caches in memory + `sessionStorage`, and rate-limits to `1 request / 10 s`.
- **100% Offline-Safe (GitHub Pages Ready):** When deployed as a static build or run without `.env.local` / AI gateway, `AiController` detects no gateway is configured and serves authored local dialogue and hints **instantly with zero failed network requests and zero console errors**.

---

## Strict MVC Architecture & Extensibility

```text
src/
  models/        Pure TypeScript (zero Phaser imports): characters, tuning, lifeModel,
                 hazards, checkpointModel, hints, dialogue, saveModel (v1->v2 migration)
  controllers/   AiController, HintDirectorController (Pip), FSM & ability orchestration
  routes/        SceneRouter (locked <=350 ms crystal-shard, iris & fade transitions)
  views/
    ui/          Design tokens (theme.ts) + reusable Panel, DialogueBox, HeartBar,
                 AbilitySlot, CheckpointPips, HintBubble, BossHealthBar
    audio/       Zero-dependency Web Audio procedural music & per-Guardian SFX engine
  entities/      11-state Player FSM, ElementReactive puzzle props, 3-phase UmbraBoss
  levels/        worlds.ts + world1/1-1.json .. 1-5.json
  scenes/        Boot, Preload, StoryIntro, Title, LevelSelect (World Map), Settings,
                 Game, Hud, UnlockSequence, Pause, Result, Ending, Credits
```

---

## Verification & Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server + `/llm` proxy on `http://localhost:5173/` |
| `npm run validate` | Validate all 5 levels (rectangular grid, safe checkpoints `<= 3`, gap reachability) |
| `npm run typecheck` | Strict `tsc --noEmit` check |
| `npm test` | Run all 8 Vitest unit test suites (44 tests) |
| `npm run test:e2e` | Run all 5 Playwright Chromium end-to-end tests |
| `npm run build` | Production static bundle into `dist/` |
| **`npm run check`** | **Full submission gate:** `Decodify` identity + secret scan + `validate` + `typecheck` + `test` + `build` |

---

## Credits & License

- **Starter Kit Baseline:** Forkship / Decode December Hackathon (`Decodify_Starter`), including `public/assets/demo-*.png` reference sheets.
- **Art & Audio:** 100% original procedural HTML5 Canvas 2D pixel art (`src/core/textures.ts`, `src/core/background.ts`) and Web Audio API procedural synthesis (`src/views/audio/AudioView.ts`).
- Full details in [docs/CREDITS.md](docs/CREDITS.md), [docs/DESIGN_DECISIONS.md](docs/DESIGN_DECISIONS.md), [docs/TECH_PLAN.md](docs/TECH_PLAN.md), and [docs/DEMO_VIDEO_SCRIPT.md](docs/DEMO_VIDEO_SCRIPT.md). Released under the [MIT License](LICENSE).
