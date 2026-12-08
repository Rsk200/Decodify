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

async function dropIntoPit(page: Page): Promise<void> {
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.player.x, scene.level.heightPx + 200);
  });
}

test('death prompt offers checkpoint respawn or full restart', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect.poll(() => activeScenes(page), { timeout: 15_000 }).toContain('Title');
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('Game');
  await page.waitForTimeout(300);

  // Die -> prompt -> respawn at checkpoint (C)
  await dropIntoPit(page);
  await expect.poll(() => activeScenes(page), { timeout: 5_000 }).toContain('DeathPrompt');
  await page.keyboard.press('KeyC');
  await expect.poll(() => activeScenes(page)).not.toContain('DeathPrompt');
  // Regression: the death float-away tween must not drag the respawned hero back into the pit.
  await page.waitForTimeout(1500);
  const afterRespawn = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    return {
      dead: scene.player.dead,
      active: game.scene.isActive('Game'),
      onMap: scene.player.y < scene.level.heightPx,
    };
  });
  expect(afterRespawn).toEqual({ dead: false, active: true, onMap: true });

  // Die again -> prompt -> restart from beginning (R) with full hearts
  await page.waitForTimeout(300);
  await dropIntoPit(page);
  await expect.poll(() => activeScenes(page), { timeout: 5_000 }).toContain('DeathPrompt');
  await page.keyboard.press('KeyR');
  await expect.poll(() => activeScenes(page)).not.toContain('DeathPrompt');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
        const scene = game.scene.getScene('Game');
        return game.scene.isActive('Game') && scene.player && !scene.player.dead;
      }),
    )
    .toBe(true);

  expect(errors, errors.join('\n')).toEqual([]);
});

test('U turns Judge Mode on and Ctrl+U turns it off again', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect.poll(() => activeScenes(page), { timeout: 15_000 }).toContain('Title');
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.waitForTimeout(200);

  const levels = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('decodify.save.v1') ?? '{}').unlockedLevels ?? [],
    );

  await page.keyboard.press('KeyU');
  await expect.poll(levels).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5']);

  await page.waitForTimeout(250);
  await page.keyboard.press('Control+KeyU');
  await expect.poll(levels).toEqual(['1-1']);
  expect(await activeScenes(page)).toContain('LevelSelect');

  expect(errors, errors.join('\n')).toEqual([]);
});
