import { expect, test } from '@playwright/test';

test('renders the FABLE home experience in English by default', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('FABLE');
  await expect(page.locator('a.brand')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Make room for a good story.' })).toBeVisible();
  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.brand-mark')).toHaveAttribute('src', '/brand/fable-mark.svg');
  await expect(page.locator('.hero-visual .showcase-main')).toHaveAttribute('src', '/brand/fable-hero.webp');
  await expect(page.locator('.hero-visual .showcase-secondary')).toHaveAttribute('src', '/brand/fable-showcase.webp');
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

test('cycles through Arabic, French and Spanish with correct direction', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch language' }).click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#hero-title')).toContainText('كل لَمّة');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'rtl');

  await page.getByRole('button', { name: 'تغيير اللغة' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');

  await page.getByRole('button', { name: 'Changer de langue' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { name: /Haced sitio/ })).toBeVisible();
});

test('closes the theme picker with the unified Escape back action', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Appearance' }).click();
  await expect(page.getByRole('heading', { name: 'Set the atmosphere' })).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(page.getByRole('heading', { name: 'Set the atmosphere' })).toBeHidden();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'purpleGalaxy');
});
