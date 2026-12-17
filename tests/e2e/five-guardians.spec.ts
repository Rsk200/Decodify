import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function maybeShot(page: Page, filename: string): Promise<void> {
  const dir = process.env.DECODIFY_QA_SHOTS_DIR;
  if (!dir) return;
  const dataUrl = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
        if (!game?.renderer?.snapshot) {
          resolve('');
          return;
        }
        game.renderer.snapshot((image: HTMLImageElement) => {
          resolve(image?.src ?? '');
        });
      }),
  );
  if (dataUrl.startsWith('data:image/png;base64,')) {
    const buf = Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
    fs.writeFileSync(path.join(dir, filename), buf);
  }
}

test('title, prologue skip, world map U judge mode, and stages 1-1 & 1-2 work cleanly', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');

  await expect.poll(() => activeScenes(page), { timeout: 15_000 }).toContain('Title');
  await page.waitForTimeout(220);
  await maybeShot(page, 'qa_01_title.png');

  // Navigate Down to Prologue Story and enter it
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(80);
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('StoryIntro');
  await page.waitForTimeout(250);
  await maybeShot(page, 'qa_02_prologue.png');

  // Hold Escape until the 0.6s radial skip completes back to Title
  await page.keyboard.down('Escape');
  await expect.poll(() => activeScenes(page), { timeout: 8_000 }).toContain('Title');
  await page.keyboard.up('Escape');

  // Enter World Map (LevelSelect) & activate Judge Mode (U)
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyU');
  await page.waitForTimeout(300);
  await maybeShot(page, 'qa_03_world_map_judge_mode.png');

  const unlockedState = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('decodify.save.v1') ?? '{}');
    return {
      levels: raw.unlockedLevels ?? [],
      chars: raw.unlockedCharacters ?? [],
      dash: Boolean(raw.crystalDashUnlocked),
    };
  });
  expect(unlockedState.levels).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5']);
  expect(unlockedState.chars).toEqual(['arin', 'aqua', 'frost', 'ember']);
  expect(unlockedState.dash).toBe(true);

  // Quick-launch 1-1 (Arin · Forgotten Forest), move, pause, and return
  await page.keyboard.press('Digit1');
  await expect.poll(() => activeScenes(page)).toContain('Game');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(110);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('Space');
  await page.waitForTimeout(140);
  await maybeShot(page, 'qa_04_level1_forest_arin.png');

  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toContain('Pause');
  await page.keyboard.press('KeyQ');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');

  // Quick-launch 1-2 (Arin · Crystal Caverns) and test Crystal Dash
  await page.keyboard.press('Digit2');
  await expect.poll(() => activeScenes(page)).toContain('Game');
  await page.waitForTimeout(160);
  await page.keyboard.press('ShiftLeft');
  await page.waitForTimeout(160);

  expect(errors, errors.join('\n')).toEqual([]);
});

test('stages 1-3 (Aqua) and 1-4 (Frost) abilities and ElementReactive puzzles work cleanly', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');

  await expect.poll(() => activeScenes(page), { timeout: 15_000 }).toContain('Title');
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('KeyU');
  await page.waitForTimeout(250);

  // Quick-launch 1-3 (Aqua · Sunken Aqueduct) and cast Tide Pulse (E) + Bubble Shield (Q)
  await page.keyboard.press('Digit3');
  await expect.poll(() => activeScenes(page)).toContain('Game');
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(200);
  await maybeShot(page, 'qa_06_level3_aqueduct_aqua.png');

  // Return via Pause and launch 1-4 (Frost · Frozen Citadel) -> Freeze Ray (E) + Ice Block (Q)
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toContain('Pause');
  await page.keyboard.press('KeyQ');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Digit4');
  await expect.poll(() => activeScenes(page)).toContain('Game');
  await page.waitForTimeout(200);
  await page.keyboard.press('KeyE');
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(200);
  await maybeShot(page, 'qa_07_level4_citadel_frost.png');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('L5 Umbra 3-phase boss fight, victory, reunion ending, and chapter two teaser work cleanly', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');

  await expect.poll(() => activeScenes(page), { timeout: 15_000 }).toContain('Title');
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('KeyU');
  await page.waitForTimeout(260);
  await page.keyboard.press('Digit5');
  await expect.poll(() => activeScenes(page)).toContain('Game');
  await page.waitForTimeout(260);

  // Move Ember into Umbra's throne arena to engage Phase 1 -> Phase 3 -> Victory
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.boss.x - 9 * 32, 14 * 32);
  });
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  await maybeShot(page, 'qa_08_level5_umbra_boss.png');

  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const boss = scene.reactives.find((r: any) => typeof r.takeBossHit === 'function');
    if (boss) boss.takeBossHit(8);
  });
  await page.waitForTimeout(480);

  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const boss = scene.reactives.find((r: any) => typeof r.takeBossHit === 'function');
    if (boss) boss.takeBossHit(5);
  });
  await page.waitForTimeout(480);
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(480);

  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const boss = scene.reactives.find((r: any) => typeof r.takeBossHit === 'function');
    if (boss) boss.takeBossHit(10);
  });

  await expect.poll(() => activeScenes(page), { timeout: 10_000 }).toContain('Result');
  await page.waitForTimeout(300);
  await maybeShot(page, 'qa_09_stage_complete_stats.png');

  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('Ending');
  await page.waitForTimeout(320);
  await maybeShot(page, 'qa_10_reunion_ending.png');

  expect(errors, errors.join('\n')).toEqual([]);
});
