# Design Decisions & Repository-Truth Reconciliations

Per Operating Rule #1 (*"Repository truth beats this prompt. If this prompt conflicts with the official docs or existing architecture, the docs win. Note the conflict and your resolution in `docs/DESIGN_DECISIONS.md`"*), the following architectural decisions reconcile the Master Build Specification with the starter repository's hard verification gates and existing tests.

## 1. Preserving `'DECODIFY'` inside `src/scenes/BootScene.ts`
- **Repository Truth:** `scripts/verify-submission.ts` (`npm run check`) reads `src/scenes/BootScene.ts` directly and fails if `!bootScene.includes('DECODIFY')`.
- **Resolution:** `BootScene`, `PreloadScene` (upgraded to the real-progress Loading Screen), and `TitleScene` (displaying `'DECODIFY'` with subtitle `'THE FIVE GUARDIANS — RISE OF THE LOST KINGDOM'`) remain exported from `src/scenes/BootScene.ts`, while delegating UI rendering to `src/views/` and transitions to `src/routes/SceneRouter.ts`.

## 2. Preserving Judge Quickstart (`Enter` × 2) & Playwright E2E Flow (`tests/e2e/smoke.spec.ts`)
- **Repository Truth:** `docs/Decodify_Problem_Statement.pdf` (Section 1) states: *"Open the Vite URL in your browser, click the canvas if needed, and press Enter twice to move past Title and Level Select into Level 1."* Furthermore, `tests/e2e/smoke.spec.ts` asserts:
  1. Initial boot reaches scene key `'Title'` automatically without blocking on input.
  2. Pressing `Enter` on `'Title'` activates `'LevelSelect'` within `400 ms`.
  3. Pressing `Enter` on `'LevelSelect'` activates `'Game'` (`1-1`) and `'Hud'` within `700 ms`.
  4. Touching `goal` activates `'Result'` with `scene.result.outcome === 'complete'`.
  5. Pressing `Enter` on `'Result'` starts `'Game'` (`1-2`).
- **Resolution:**
  - `PreloadScene` tracks real Phaser loader progress (`load.on('progress')` & `filecomplete`) and transitions automatically into `TitleScene`; Web Audio unlocks on the first key, pointer, or gamepad gesture anywhere.
  - World Map uses the existing scene key `SCENES.LEVEL_SELECT = 'LevelSelect'`, and Level Complete / Game Over uses `SCENES.RESULT = 'Result'` (with `public result: RunResult`).
  - On `TitleScene`, the default focused action enters the World Map (`LevelSelect`), while **Prologue (Story Intro)** is immediately accessible in the Title menu (and gently prompted on first World Map entry without stealing `Enter` focus).

## 3. Backward-Compatible `SaveManager` v2 & Storage Key (`decodify.save.v1`)
- **Repository Truth:** `tests/unit/saveManager.test.ts` and `tests/e2e/smoke.spec.ts` read/write `localStorage.getItem('decodify.save.v1')`, assert `unlocked` contains `'1-1'` / `'1-2'`, assert `best['1-1']` exists, and assert unknown versions (`version: 99`) reset cleanly.
- **Resolution:** `SaveManager` keeps storage key `'decodify.save.v1'`, names Chapter One levels `'1-1'` through `'1-5'`, upgrades internal schema to `version: 2` with lossless `v1 -> v2` migration and corrupt-save backup (`'decodify.save.corrupt.bak'`), and keeps `unlocked` & `best` mirrored alongside `unlockedLevels`, `completedLevels`, `unlockedCharacters`, `levelStats`, `storySeen`, and `settings`.

## 4. Uniform `32×32` Pixel Grid at `960×540` (`Scale.FIT`)
- **Repository Truth:** `src/config/game.ts`, `LevelManager.ts`, `validateLevel.ts`, and `docs/ASSETS.md` standardize on `960×540` (`16:9`, `pixelArt: true`, `roundPixels: true`) with `32×32` tiles and `32×32` character frames (`64×64` for Boss Umbra).
- **Resolution:** Every procedural biome tileset, Guardian sprite strip, hazard, reactive object, and boss frame uses consistent `1×` pixel art at the `32×32` grid scale—never mixing resolutions.

## 5. Hit vs. Lethal Damage & Invulnerability Harmony
- **Resolution:** **Lethal** hazards (bottomless pits, deep lava, crushers, lethal spike pits) cost `1` life and respawn at the last activated safe Checkpoint with `1.0 s` respawn i-frames. **Hit** hazards (enemies, projectiles, saws) cost `1` life *in-place* with knockback + `60 ms` hit-stop + `1.2 s` flicker i-frames (or are absorbed by Aqua's **Bubble Shield**), triggering Game Over only when lives reach `0`. **Soft** hazards (currents, blizzard wind) apply velocity push/knockback only.

## 6. Strict Model-View-Controller (MVC) Separation
- **Resolution:** All new domain data, rules, state machines, persistence schemas, and validators live in `src/models/` (zero Phaser/UI imports); presentation, UI design-system components, procedural pixel art, parallax, and WebAudio synthesis live in `src/views/`; gameplay controllers, input orchestration, HintDirector, and AI facade live in `src/controllers/`; and centralized scene routing/wipes live in `src/routes/SceneRouter.ts`. Existing files in `src/scenes/`, `src/systems/`, and `src/utils/` serve as clean MVC entrypoints so every starter script and test continues passing.
