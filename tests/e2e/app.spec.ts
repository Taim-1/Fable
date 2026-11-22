import { expect, test } from '@playwright/test';

test('renders the FABLE home experience in English by default', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('FABLE');
  await expect(page.getByRole('link', { name: 'FABLE' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Make room for a good story.' })).toBeVisible();
  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');
});

test('switches themes and keeps the selected appearance', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Appearance' }).click();

  const oceanBlue = page.getByRole('button', { name: /Ocean Blue/ });
  await expect(oceanBlue).toBeVisible();
  await oceanBlue.click();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'oceanBlue');
  await expect(oceanBlue).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'oceanBlue');
});

test('switches to Arabic and applies RTL direction', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch language' }).click();

  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#hero-title')).toContainText('كل لَمّة');
});
