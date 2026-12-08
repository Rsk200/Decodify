# Demo Video Script (4 Minutes 45 Seconds)

## Recording Setup
- Start dev server: `npm.cmd run dev` -> open `http://localhost:5173/` at `1920×1080`.
- Keep DevTools Console closed during main gameplay, then open briefly at `4:15` to show zero console errors and offline AI fallback proof.

---

### 0:00 – 0:25 | Real Loading Screen & Elder Lumen Prologue
- Refresh `http://localhost:5173/` to show the real Phaser loader progress bar, running Arin silhouette, and rotating tips transitioning via the crystal-shard wipe into the **DECODIFY — THE FIVE GUARDIANS** Title Screen.
- Click **Prologue Story**: showcase Elder Lumen's illustrated Ken Burns panels, typewriter text, `-6 dB` music ducking, and hold **`Esc` for `0.6 s`** to demonstrate the radial skip ring.

### 0:25 – 0:45 | Kingdom World Map, Judge Mode (`U`), & Chapter Two Fog
- Enter **Start Adventure** to open the hand-composed **Kingdom World Map**.
- Navigate to the far-right **Chapter Two — Coming Soon** fog spire node to show the deliberate sealed teaser whisper (*"Sealed… for now."*).
- Press **`U`** live: highlight the toast **"Judge mode: all levels and Guardians unlocked"**, crowns/unlocks refreshing, and **`Tab`** cycling Guardian portraits.

### 0:45 – 1:15 | L1 (`1-1` The Forgotten Forest) — Game Feel & Polish
- Launch **`1-1`** as **Arin**: demonstrate variable jump height, apex hang, coyote time, jump stretch / landing squash, dust particles, 4-layer forest parallax, and the crumbling vine-bridge sprint to the Core Shard goal.

### 1:15 – 1:45 | L2 (`1-2` Crystal Caverns) — Crystal Dash & Aqua Unlock
- Show telegraphed falling stalactites (`420 ms` shake), touch the **Crystal Shrine** to awaken 8-way **Crystal Dash (`Shift`)**, dash through a mid-air prism node to open a light bridge, walk into the **fake wall** revealing the Secret Core Fragment + Heart Crystal, and shatter **Aqua's** prison to trigger the **Unlock Sequence & Micro-Trial (`Press E`)**.

### 1:45 – 2:30 | L3 (`1-3` Sunken Aqueduct) & L4 (`1-4` Frozen Citadel)
- In **`1-3`** as **Aqua**: cast **Tide Pulse (`E`)** on a Tide Valve to flood the basin and swim upward, block a spitter dart with **Bubble Shield (`Q`)**, and demonstrate wrong-element fizzle feedback.
- In **`1-4`** as **Frost**: skate across ice floors, wall-cling, fire **Freeze Ray (`E`)** to freeze a waterfall and a moving saw blade mid-arc into solid platforms, and conjure temporary **Ice Blocks (`Q`)**.

### 2:30 – 3:00 | Lives Cap, Checkpoints & Pip's Adaptive Hint Director
- Touch a **Checkpoint Shrine** (`◇ → ◆` HUD pip), collect Heart Crystals up to the **5-Heart cap** (showing overflow converting cleanly into `+10 Crystals`), then trigger **2 deaths** in a puzzle zone to show **Pip's HintBubble** appearing in the corner and escalating to fly over and pulse the target mechanism.

### 3:00 – 3:45 | L5 (`1-5` The King's Inferno) & 3-Phase Boss Umbra
- As **Ember**: shatter cracked obsidian and light a forge brazier with **Fire Blast (`E`)**, cross lava crust with **Heat Aura (`Q`)**, and **Flame Dash (`Shift`)** through an ash barrier into the throne arena.
- Fight **Umbra, the Dark King** across **Phase 1 (*Shadow Blades*)**, **Phase 2 (*Shattered Arena*)**, and **Phase 3 (*Guardian Call*)**—pressing **`1` (Aqua)**, **`2` (Frost)**, and **`3` (Ember)** for allied assists until **Arin** awakens as the **Crystal Guardian** to land the finishing Crystal Dash!

### 3:45 – 4:15 | Reunion Cinematic, Epilogue & Chapter Two Teaser
- Let the **Four-Beam Core Restoration**, Guardian epilogue dialogue, and Umbra's cracked-crown **Chapter Two Teaser** (*"The Core was never the only one."*) roll into **Credits**.

### 4:15 – 4:45 | Strict MVC Architecture, `npm run check` & Offline AI Proof
- Briefly show `src/models/`, `src/controllers/`, `src/views/`, and `src/routes/SceneRouter.ts`, confirm AI dialogue degrades instantaneously offline with zero stalls when no gateway is running, and show terminal output of **`npm.cmd run check` exiting `0`** (`5 levels valid`, `44 unit tests passed`, production `dist/` built).
