# Team, Asset & Technical Credits

## 0. Development Team (Decode December Hackathon)

| Team Member | GitHub | Role |
| :--- | :--- | :--- |
| **Rabbi Sadnan Khan** | [@Rsk200](https://github.com/Rsk200) | Game Direction, Core Architecture, Gameplay Systems & QA |
| **Mohammad Talha** | [@Talha01-cyber](https://github.com/Talha01-cyber) | Level Design, Guardian Mechanics, Boss Encounter & Polish |
| **Rakibul Hasan** | [@sojunrakib](https://github.com/sojunrakib) | UI/UX Design System, Narrative, Procedural Art/Audio & AI Integration |

Every sprite, realm, UI frame, particle, piece of music and sound effect in **Decodify — The Five Guardians: Rise of the Lost Kingdom** is our own work, produced by code in this repository. The exceptions are the two open-licensed fonts below and the demo sprites shipped with the official `Decodify_Starter` repository.

## 1. Visual Assets & Fonts

| Asset | Author / Source | License | Location |
| :--- | :--- | :--- | :--- |
| Guardian animation sheets, key art and portraits (`Arin` in three forms, `Aqua`, `Frost`, `Ember`), `Umbra`, enemies, keepers, `Pip`, terrain and props | Original canvas painters, baked with `npm run art:bake` | MIT (Original Hackathon Work) | `src/art/`, `public/art/` |
| Five painted parallax realms, world map and ambient particle systems | Original code | MIT (Original Hackathon Work) | `src/art/scenery.ts`, `src/core/background.ts`, `src/core/worldMap.ts` |
| Starter Demo Sprites (`demo-hero.png`, `demo-npc.png`, `demo-enemy.png`) | Forkship / Decode December Organizers (`Decodify_Starter`) | Starter Kit License | `public/assets/` |
| Cinzel (700, 900) | Natanael Gama | SIL Open Font License 1.1 | `public/fonts/` (`OFL-Cinzel.txt`) |
| Rajdhani (600, 700) | Indian Type Foundry | SIL Open Font License 1.1 | `public/fonts/` (`OFL-Rajdhani.txt`) |

## 2. Music & Sound Effects

| Asset | Author / Source | License | Location |
| :--- | :--- | :--- | :--- |
| 10 arranged pieces (`title`, `forest`, `cavern`, `aqueduct`, `citadel`, `inferno`, `boss1`, `boss2`, `boss3`, `ending`) | Original score played by a Web Audio synthesizer | MIT (Original Hackathon Work) | `src/views/audio/score.ts`, `AudioView.ts` |
| Per-Guardian Elemental SFX Palettes (`crystal`, `water`, `ice`, `fire`), UI Feedback, Checkpoints, Pickups & Footsteps (±5% pitch jitter) | Original Web Audio API Synthesizer | MIT (Original Hackathon Work) | `src/views/audio/AudioView.ts` |
