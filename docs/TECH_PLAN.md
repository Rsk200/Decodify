# Technical Plan — Decodify: The Five Guardians

## 1. MVC Layer Map

| MVC Layer | Directory | Responsibility | Phaser Import Allowed? |
| :--- | :--- | :--- | :---: |
| **Models** | `src/models/` | Character specs, physics tuning constants, life/heart cap rules, hazard table, checkpoint state, Pip hint escalation logic, story/dialogue scripts, Save v2 schema & migration, level reachability math | **No** (Pure TS, Node/Vitest-safe) |
| **Controllers** | `src/controllers/` | `InputController` (keyboard/mouse/touch/gamepad + rebinding), `PlayerController` (11-state FSM + game feel), `AbilityController` & `ElementInteractionController`, `UmbraBossController` (3-phase FSM + Guardian assists), `HintDirectorController`, `AiController` (timeout/validation/cache/rate-limit over `src/ai/client.ts`) | Types/orchestration only |
| **Views** | `src/views/` & `src/scenes/` | `src/views/ui/` (design tokens + 11 components), `src/views/art/` (procedural biome pixel-art + 4-layer parallax), `src/views/audio/` (WebAudio synth music + per-Guardian SFX), thin Phaser scene views | **Yes** |
| **Routes** | `src/routes/` | `SceneRouter.ts` (`fade`, `iris`, `crystal-shard` wipes `<= 350 ms`, input lock, judge `U` route helpers) | **Yes** |

## 2. Feature-to-File Mapping

- **Characters & Abilities:** `src/models/characters.ts`, `src/controllers/PlayerController.ts`, `src/controllers/AbilityController.ts`, `src/entities/Player.ts`
- **Element-Reactive Mechanics:** `src/entities/mechanics/ElementReactive.ts`, `src/entities/mechanics/*`, registered in `src/content/index.ts`
- **Lives, Damage & Checkpoints:** `src/models/lifeModel.ts`, `src/models/hazards.ts`, `src/models/checkpointModel.ts`, `src/entities/CheckpointShrine.ts`, `src/entities/HeartCrystal.ts`, `src/entities/SecretShard.ts`
- **Save v2 & Settings:** `src/models/saveModel.ts`, `src/systems/SaveManager.ts`, `src/scenes/SettingsScene.ts`
- **UI Design System & Screens:** `src/views/ui/theme.ts`, `src/views/ui/components/*`, `src/scenes/BootScene.ts`, `src/scenes/StoryIntroScene.ts`, `src/scenes/LevelSelectScene.ts` (World Map), `src/scenes/HudScene.ts`, `src/scenes/PauseScene.ts`, `src/scenes/ResultScene.ts`, `src/scenes/UnlockSequenceScene.ts`, `src/scenes/EndingScene.ts`, `src/scenes/CreditsScene.ts`
- **Five Levels & Boss:** `src/levels/worlds.ts`, `src/levels/world1/1-1.json` .. `1-5.json`, `src/entities/boss/UmbraBoss.ts`, `src/controllers/UmbraBossController.ts`
- **Adaptive Hints & AI:** `src/models/hints.ts`, `src/controllers/HintDirectorController.ts`, `src/controllers/AiController.ts`, `src/ai/client.ts`
- **Validation & QA:** `src/models/levelReachability.ts`, `src/utils/validateLevel.ts`, `tests/unit/*.test.ts`, `tests/e2e/smoke.spec.ts`
