import { test, expect } from '@playwright/test';

const layouts = [
  { id: 'phone-360-ltr', width: 360, height: 800, language: 'en', columns: 2 },
  { id: 'phone-360-rtl', width: 360, height: 800, language: 'ar', columns: 2 },
  { id: 'phone-412-rtl', width: 412, height: 915, language: 'ar', columns: 2 },
  { id: 'tablet-768-portrait-rtl', width: 768, height: 1024, language: 'ar', columns: 2 },
  { id: 'tablet-1024-landscape-ltr', width: 1024, height: 768, language: 'en', columns: 4 },
  { id: 'phone-844-landscape-rtl', width: 844, height: 390, language: 'ar', columns: 4 },
];
const games = [
  { id: 'mafia', min: 4, max: 20 }, { id: 'outside', min: 3, max: 20 },
  { id: 'who', min: 2, max: 20 }, { id: 'word', min: 4, max: 20 },
  { id: 'charades', min: 3, max: 18 }, { id: 'most-likely', min: 3, max: 18 },
  { id: 'word-chain', min: 2, max: 18 }, { id: 'draw', min: 3, max: 18 },
];

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  return () => expect(errors).toEqual([]);
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (const animation of document.getAnimations()) {
      try { animation.finish(); } catch { /* An already-finished transition needs no action. */ }
    }
  });
}

async function checkLayout(page) {
  const metrics = await page.evaluate(() => {
    const grid = document.querySelector('.home-v3-game-grid');
    const nav = document.querySelector('.home-v3-nav');
    if (!grid || !nav) throw new Error('The catalogue grid or bottom navigation is missing.');
    const n = nav.getBoundingClientRect();
    return {
      viewportWidth: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      columns: getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length,
      nav: { left: n.left, right: n.right, width: n.width, height: n.height },
    };
  });
  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth + 1);
  expect(metrics.nav.width).toBeGreaterThan(0);
  expect(metrics.nav.height).toBeGreaterThan(0);
  expect(metrics.nav.left).toBeGreaterThanOrEqual(-1);
  expect(metrics.nav.right).toBeLessThanOrEqual(metrics.viewportWidth + 1);
  return metrics;
}

for (const layout of layouts) {
  test(`home layout ${layout.id} keeps the catalogue and bottom navigation inside the viewport`, async ({ page }, testInfo) => {
    const assertNoErrors = watchErrors(page);
    await page.setViewportSize({ width: layout.width, height: layout.height });
    await page.goto('/');
    await expect(page.locator('.home-screen-v3')).toBeVisible();
    const language = page.locator('.home-v3-language select');
    if (await language.inputValue() !== layout.language) await language.selectOption(layout.language);
    await expect(page.locator('html')).toHaveAttribute('dir', layout.language === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator('.home-v3-game-card')).toHaveCount(4);
    await expect(page.locator('.home-v3-player-count')).toHaveCount(0);
    const images = await page.locator('.home-v3-game-card img').evaluateAll(async list => {
      await Promise.all(list.map(image => image.decode()));
      return list.map(image => ({ width: image.naturalWidth, height: image.naturalHeight }));
    });
    expect(images.every(image => image.width > 0 && image.height > 0)).toBe(true);
    await settle(page);
    const metrics = await checkLayout(page);
    expect(metrics.columns).toBe(layout.columns);
    await page.screenshot({ path: testInfo.outputPath(`${layout.id}.png`), fullPage: true, animations: 'disabled' });
    assertNoErrors();
  });
}

test('Arabic setup keeps the player counter ordered and inside a 360px viewport', async ({ page }, testInfo) => {
  const assertNoErrors = watchErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.locator('.home-v3-game-card').first().click();
  await expect(page.locator('.setup-player-count')).toHaveAttribute('dir', 'ltr');
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
  await page.screenshot({ path: testInfo.outputPath('setup-360-rtl.png'), fullPage: true, animations: 'disabled' });
  assertNoErrors();
});

test('each game reveals its own player range and matched cover only after selection', async ({ page }) => {
  const assertNoErrors = watchErrors(page);
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto('/');
  const language = page.locator('.home-v3-language select');
  if (await language.inputValue() !== 'en') await language.selectOption('en');
  for (let index = 0; index < games.length; index += 1) {
    const game = games[index];
    if (!game) throw new Error(`Missing game fixture at index ${index}.`);
    const gameId = game.id;
    if (index >= 4) await page.locator('.home-v3-pagination button').nth(1).click();
    await expect(page.locator('.home-v3-player-count')).toHaveCount(0);
    const card = page.locator('.home-v3-game-card').nth(index % 4);
    const cardArt = card.locator('img');
    await expect(cardArt).toHaveAttribute('src', `/games/photos/${gameId}.webp`);
    await cardArt.evaluate(image => image.decode());
    await card.click();
    const setup = page.locator('.setup-screen');
    await expect(setup).toHaveAttribute('data-game-id', gameId);
    const range = await setup.evaluate(element => ({
      min: Number(element.getAttribute('data-min-players')),
      max: Number(element.getAttribute('data-max-players')),
    }));
    expect(range.min).toBe(game.min);
    expect(range.max).toBe(game.max);
    await expect(page.locator('.setup-player-count')).toHaveText(`${range.min} / ${range.max}`);
    await expect(page.locator('.setup-hint')).toContainText(`Minimum: ${range.min}`);
    await expect(page.locator('.setup-hint')).toContainText(`Maximum: ${range.max}`);
    const setupArt = page.locator('.setup-screen .game-art img');
    await expect(setupArt).toHaveAttribute('src', `/games/photos/${gameId}.webp`);
    await setupArt.evaluate(image => image.decode());
    await page.locator('.fable-topbar-back').click();
    await expect(page.locator('.home-screen-v3')).toBeVisible();
  }
  assertNoErrors();
});
