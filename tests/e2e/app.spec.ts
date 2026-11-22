import { expect, test } from '@playwright/test';

test('renders the FABLE product shell', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('FABLE');
  await expect(page.getByRole('heading', { name: 'FABLE' })).toBeVisible();
  await expect(page.getByText('One phone. Four games. Endless stories.')).toBeVisible();
});
