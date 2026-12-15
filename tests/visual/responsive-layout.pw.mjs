import { test, expect } from '@playwright/test';

const layouts = [
  { id: 'phone-360-ltr', width: 360, height: 800, language: 'en', columns: 2 },
  { id: 'phone-360-rtl', width: 360, height: 800, language: 'ar', columns: 2 },
  { id: 'phone-412-rtl', width: 412, height: 915, language: 'ar', columns: 2 },
  { id: 'tablet-768-portrait-rtl', width: 768, height: 1024, language: 'ar', columns: 2 },
  { id: 'tablet-1024-landscape-ltr', width: 1024, height: 768, language: 'en', columns: 4 },
  { id: 'phone-844-landscape-rtl', width: 844, height: 390, language: 'ar', columns: 4 },
];

async function settlePage(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (const animation of document.getAnimations()) {
      try { animation.finish(); } catch { /* An already-finished transition needs no action. */ }
    }
  });
}

async function checkNoHorizontalOverflow(page) {
  const metrics = await page.evaluate(() => {
    const grid = document.querySelector('.home-v3-game-grid');
    if (!grid) throw new Error('The game catalogue grid is missing.');
    return {
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      columns: getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length,
      cards: Array.from(document.querySelectorAll('.home-v3-game-card')).map(card => {
        const rect = card.getBoundingClientRect();
        return { left: rect.left, right: rect.right };
      }),
    };
  });

  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth + 1);
  for (const card of metrics.cards) {
    expect(card.left).toBeGreaterThanOrEqual(-1);
    expect(card.right).toBeLessThanOrEqual(metrics.viewportWidth + 1);
  }
  return metrics;
}

for (const layout of layouts) {
  test(`home layout ${layout.id} keeps the reference grid and page bounds`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: layout.width, height: layout.height });
    await page.goto('/');
    await expect(page.locator('.home-screen-v3')).toBeVisible();

    const languageSelect = page.locator('.home-v3-language select');
    await expect(languageSelect).toBeVisible();
    if (await languageSelect.inputValue() !== layout.language) {
      await languageSelect.selectOption(layout.language);
    }

    await expect(page.locator('html')).toHaveAttribute('lang', layout.language);
    await expect(page.locator('html')).toHaveAttribute('dir', layout.language === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator('.home-v3-game-card')).toHaveCount(4);
    await settlePage(page);

    const metrics = await checkNoHorizontalOverflow(page);
    expect(metrics.columns).toBe(layout.columns);

    await page.screenshot({
      path: testInfo.outputPath(`${layout.id}.png`),
      fullPage: true,
      animations: 'disabled',
    });
  });
}

test('Arabic settings stay inside a narrow phone viewport', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await expect(page.locator('.home-screen-v3')).toBeVisible();
  await page.locator('.home-v3-profile').click();
  await expect(page.locator('.settings-screen')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const metrics = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    card: (() => {
      const rect = document.querySelector('.settings-card').getBoundingClientRect();
      return { left: rect.left, right: rect.right };
    })(),
  }));
  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth + 1);
  expect(metrics.card.left).toBeGreaterThanOrEqual(-1);
  expect(metrics.card.right).toBeLessThanOrEqual(metrics.viewportWidth + 1);
  await page.screenshot({
    path: testInfo.outputPath('settings-360-rtl.png'),
    fullPage: true,
    animations: 'disabled',
  });
});

test('Arabic game setup keeps player controls visible on a narrow phone', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await expect(page.locator('.home-screen-v3')).toBeVisible();
  await page.locator('.home-v3-game-card').first().click();
  await expect(page.locator('.setup-screen')).toBeVisible();
  await expect(page.locator('.player-input-row').first()).toBeVisible();
  const playerRows = await page.locator('.player-input-row').count();
  await expect(page.locator('.player-order-button svg path')).toHaveCount(playerRows * 2);
  const metrics = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth + 1);
  await page.screenshot({
    path: testInfo.outputPath('setup-360-rtl.png'),
    fullPage: true,
    animations: 'disabled',
  });
});
