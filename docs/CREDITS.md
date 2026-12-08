# Team, Asset & Technical Credits

## 0. Development Team (Decode December Hackathon)

| Team Member | GitHub | Role |
| :--- | :--- | :--- |
| **Rabbi Sadnan Khan** | [@Rsk200](https://github.com/Rsk200) | Game Direction, Core Architecture, Gameplay Systems & QA |
| **Mohammad Talha** | [@Talha01-cyber](https://github.com/Talha01-cyber) | Level Design, Guardian Mechanics, Boss Encounter & Polish |
| **Rakibul Hasan** | [@sojunrakib](https://github.com/sojunrakib) | UI/UX Design System, Narrative, Procedural Art/Audio & AI Integration |

Every visual sprite, biome tileset, UI frame, particle, music loop, and sound effect in **Decodify — The Five Guardians: Rise of the Lost Kingdom** is either generated procedurally in-engine by our own code or shipped with the official `Decodify_Starter` repository.

## 1. Visual Assets & Fonts

| Asset | Author / Source | License | Location |
| :--- | :--- | :--- | :--- |
| Guardian Spritesheets (`Arin`, `Aqua`, `Frost`, `Ember`), Boss `Umbra`, `Pip`, Portraits, Biome Tilesets (`forest`, `cavern`, `aqueduct`, `citadel`, `inferno`), Checkpoints, Pickups & `ElementReactive` Props | Original procedural HTML5 Canvas 2D code | MIT (Original Hackathon Work) | `src/core/textures.ts` |
| 4-Layer Biome Parallax, God-Rays, Aurora & Ambient Particle Systems | Original Phaser Graphics & Particle code | MIT (Original Hackathon Work) | `src/core/background.ts` |
| Starter Demo Sprites (`demo-hero.png`, `demo-npc.png`, `demo-enemy.png`) | Forkship / Decode December Organizers (`Decodify_Starter`) | Starter Kit License | `public/assets/` |
| Typography (`Trebuchet MS`, `Segoe UI`, `Cascadia Mono`, system UI & monospace stacks) | OS System Font Stack (zero external font files bundled) | N/A (System Stack) | `src/config/game.ts` |

## 2. Music & Sound Effects

| Asset | Author / Source | License | Location |
| :--- | :--- | :--- | :--- |
| 10 Procedural World & Boss Music Loops (`title`, `forest`, `cavern`, `aqueduct`, `citadel`, `inferno`, `boss1`, `boss2`, `boss3`, `ending`) with 800 ms crossfade & -6 dB dialogue ducking | Original Web Audio API Synthesizer | MIT (Original Hackathon Work) | `src/views/audio/AudioView.ts` |
| Per-Guardian Elemental SFX Palettes (`crystal`, `water`, `ice`, `fire`), UI Feedback, Checkpoints, Pickups & Footsteps (±5% pitch jitter) | Original Web Audio API Synthesizer | MIT (Original Hackathon Work) | `src/views/audio/AudioView.ts` |
