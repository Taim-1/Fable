import { expect, test } from '@playwright/test';

test('renders the FABLE game hub in English with four game modes', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('FABLE');
  await expect(page.getByRole('heading', { name: 'FABLE', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Mafia/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Outside the Story/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Who Am I/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Guess the Word/ })).toBeVisible();
  await expect(page.locator('.offline-pill').filter({hasText:'100% OFFLINE'})).toBeVisible();
  await expect(page.locator('.fable-app')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.brand-lockup img')).toHaveAttribute('src', '/brand/fable-mark.svg');
  await expect(page.locator('.game-tile .tile-art img')).toHaveCount(4);
});

test('opens a game, validates players and starts a private handoff flow', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Outside the Story/ }).click();
  await expect(page.getByRole('heading', { name: 'Players' })).toBeVisible();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();
  await expect(page.getByText('Alex')).toBeVisible();
  await page.getByRole('button', { name: /I’m ready/ }).click();
  await expect(page.getByRole('heading', { name: 'Tap to reveal' })).toBeVisible();
});

test('changes and persists the selected theme', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Themes' }).click();
  const oceanBlue = page.getByRole('button', { name: /Ocean Blue/ });
  await expect(oceanBlue).toBeVisible();
  await oceanBlue.click();
  await expect(page.locator('.fable-app')).toHaveAttribute('data-theme', 'oceanBlue');
  await page.reload();
  await expect(page.locator('.fable-app')).toHaveAttribute('data-theme', 'oceanBlue');
});

test('switches language from settings and applies RTL for Arabic', async ({ page }) => {
  await page.goto('/');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('combobox').selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('.fable-app')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'اجعل FABLE على ذوقك' })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
});


test('Mafia assigns private roles and reaches the night phase', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Mafia/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  for (let index = 0; index < 4; index += 1) {
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await page.locator('.secret-card').click();
    await page.locator('.reveal-card .primary-action').click();
  }

  await expect(page.getByText(/Night phase/)).toBeVisible();
  await page.getByRole('button', { name: /I’m ready/ }).click();
  await expect(page.locator('.play-card h1')).not.toHaveText('Pass the phone to');
});

test('Guess the Word keeps the word private before the timed round', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Guess the Word/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();
  await page.getByRole('button', { name: /I’m ready/ }).click();
  await expect(page.getByRole('heading', { name: 'Tap to see the word privately.' })).toBeVisible();

  await page.locator('.secret-card').click();
  const privateWord = (await page.locator('.secret-card').innerText()).trim();
  await page.getByRole('button', { name: /Hide the word and start the turn/ }).click();
  await expect(page.locator('.play-card')).not.toContainText(privateWord);
  await expect(page.getByText(/Team A · Alex/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Correct ✓' })).toBeVisible();
});
