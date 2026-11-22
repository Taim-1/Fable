import { expect, test } from '@playwright/test';

test('renders the FABLE home experience', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('FABLE');
  await expect(page.getByRole('link', { name: 'FABLE' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Make room for a good story.' })).toBeVisible();
});

test('switches themes and keeps the selected appearance', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Appearance' }).click();

  const deepOcean = page.getByRole('button', { name: /Deep Ocean/ });
  await expect(deepOcean).toBeVisible();
  await deepOcean.click();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'ocean');
  await expect(deepOcean).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'ocean');
});

test('switches to Arabic and applies RTL direction', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch language' }).click();

  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('#hero-title')).toContainText('كل لَمّة');
});
