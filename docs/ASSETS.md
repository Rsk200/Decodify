# Assets and art

All character, realm and prop art is original and painted by code in `src/art/`. The painters run
once on a developer machine and the result ships as WebP files, so players only download images.

```text
src/art/*.ts  --(npm run art:bake)-->  public/art/*.webp + src/art/manifest.ts  -->  game
```

## Painters

| File | Paints |
| :--- | :--- |
| `paint.ts` | Shared brushes: gradients, rim light, outlines, glow |
| `rig.ts` | The hero skeleton and all animation poses, frame size and clip list |
| `guardians.ts` | Armour, cloaks and weapons for Arin's three forms, Aqua, Frost and Ember |
| `creatures.ts` | Umbra, husk, wraith, sentinel, scale-fish, keepers and Pip |
| `props.ts` | Pickups, shrines, hazards, platforms, effects and ability icons |
| `scenery.ts` | Five realms: sky, far, mid, near and foreground layers plus terrain |
| `portraits.ts` | Dialogue portraits and key art framing |
| `bake.ts` | Runs every painter; driven by `scripts/bake-art.ts` |

`manifest.ts` is generated. Do not edit it by hand.

## Changing the art

1. Edit a painter.
2. Run `npm run art:bake`. Pass name prefixes to repaint only some files, for example
   `npm run art:bake -- hero-aqua splash-aqua`. It needs Playwright's Chromium
   (`npx playwright install chromium`).
3. Commit the changed files in `public/art/` and `manifest.ts`.

## Resolution

Gameplay, layout and physics use a 960×540 logical canvas with 32 px tiles. `src/core/hd.ts`
renders it at up to 1920×1080 and gives each hi-res frame its logical size, so code never deals
with real pixels. Without a GPU the game drops to 960×540 and lighter backgrounds by itself;
`?scale=1` to `?scale=2` in the URL overrides the choice.

## Texture keys

Code refers to `TEX` in `src/core/textures.ts`. Heroes use `hero-<look>`, `splash-<look>` and
`portrait-<look>`, where a look is `arin`, `arin-shard`, `arin-awakened`, `aqua`, `frost` or `ember`.
Animations are named `<look>-<clip>`, for example `frost-strike1`.

## Using your own image

1. Put the file in `public/assets/`.
2. Load it in `PreloadScene.preload()` in `src/scenes/BootScene.ts`:
   `this.load.image('my-prop', 'assets/my-prop.png')`.
3. Use the new key in your entity.
4. Record its author and licence in [CREDITS.md](CREDITS.md).

## Audio

There are no audio files. `src/views/audio/score.ts` holds the music as chords, melodies and drum
patterns, and `AudioView.ts` synthesizes it together with every sound effect.

## Fonts

Cinzel and Rajdhani are bundled in `public/fonts/` under the SIL Open Font License 1.1.
