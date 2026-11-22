import { expect, test } from '@playwright/test';

test('renders the FABLE home experience in Arabic first', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('FABLE');
  await expect(page.getByRole('link', { name: 'FABLE' })).toBeVisible();
  await expect(page.locator('#hero-title')).toContainText('كل لَمّة');
  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'rtl');
});

test('switches themes and keeps the selected appearance', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'المظهر' }).click();

  const oceanBlue = page.getByRole('button', { name: /أزرق المحيط/ });
  await expect(oceanBlue).toBeVisible();
  await oceanBlue.click();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'oceanBlue');
  await expect(oceanBlue).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(page.locator('.app-shell')).toHaveAttribute('data-theme', 'oceanBlue');
});

test('switches to English and applies LTR direction', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'تغيير اللغة' }).click();

  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('#hero-title')).toContainText('Make room for');
});
