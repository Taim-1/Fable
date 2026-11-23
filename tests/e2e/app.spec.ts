import { expect, test } from '@playwright/test';

test('renders the FABLE game hub in English with four game modes', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('FABLE');
  await expect(page.getByRole('heading', { name: 'FABLE', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Mafia/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Outside the Story/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Who Am I/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Guess the Word/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Mafia/ })).toHaveClass(/game-tile--crimson/);
  await expect(page.getByRole('button', { name: /Who Am I/ })).toHaveClass(/game-tile--violet/);
  await expect(page.getByRole('button', { name: /Guess the Word/ })).toHaveClass(/game-tile--blue/);
  await expect(page.locator('.home-offline').filter({hasText:'100% OFFLINE'})).toBeVisible();
  await expect(page.locator('.fable-app')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.brand-lockup img')).toHaveAttribute('src', '/brand/fable-mark.svg');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/brand/fable-app-icon.svg');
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
  await page.locator('.bottom-nav').getByRole('button', { name: 'Home' }).click();
  await expect.poll(() => page.locator('.home-hero').evaluate(element => getComputedStyle(element).backgroundImage)).toContain('theme-atlas.svg');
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
  await expect(page.getByRole('button', { name: 'Correct' })).toBeVisible();
});


test('loads the standalone brand mark and all four game artworks without broken images', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.home-brand h1')).toHaveText('FABLE');
  const emblemBox = await page.locator('.home-brand img').boundingBox();
  const wordmarkBox = await page.locator('.home-brand h1').boundingBox();
  expect(emblemBox).not.toBeNull();
  expect(wordmarkBox).not.toBeNull();
  if (emblemBox === null || wordmarkBox === null) {
    throw new Error('The FABLE emblem and wordmark must be visible.');
  }
  expect(emblemBox.y + emblemBox.height).toBeLessThan(wordmarkBox.y + 2);
  await expect(page.locator('.home-tagline')).toBeVisible();
  const images = page.locator('.home-brand img, .game-tile .tile-art img');
  await expect(images).toHaveCount(5);
  await expect.poll(async () => images.evaluateAll(nodes => nodes.every(node => {
    const image = node as HTMLImageElement;
    return image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
  }))).toBe(true);
  const gameImages = page.locator('.game-tile .tile-art img');
  await expect.poll(() => gameImages.evaluateAll(nodes => nodes.length === 4 && nodes.every(node => (node as HTMLImageElement).src.endsWith('-art.svg')))).toBe(true);
});

test('Who Am I completes its private identity reveal and three-guess round', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Who Am I/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  for (let index = 0; index < 4; index += 1) {
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await page.locator('.secret-card').click();
    await page.locator('.reveal-card .primary-action').click();
  }

  await expect(page.getByRole('textbox', { name: 'Enter your guess' })).toBeVisible();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByRole('textbox', { name: 'Enter your guess' }).fill('A deliberately incorrect answer ' + attempt);
    await page.getByRole('button', { name: 'Submit guess' }).click();
  }
  await expect(page.getByRole('heading', { name: 'The game is over' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
});

test('Outside the Story reaches private voting and resolves a full round', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Outside the Story/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  for (let index = 0; index < 4; index += 1) {
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await page.locator('.secret-card').click();
    await page.locator('.reveal-card .primary-action').click();
  }

  await expect(page.getByRole('heading', { name: 'Discuss the clues' })).toBeVisible();
  await page.getByRole('button', { name: 'Vote for the outsider' }).click();
  for (let index = 0; index < 4; index += 1) {
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await page.locator('.vote-option:not([disabled])').first().click();
  }

  const finalGuess = page.getByRole('button', { name: /I’m ready/ });
  if (await finalGuess.isVisible().catch(() => false)) {
    await finalGuess.click();
    await page.getByRole('textbox', { name: 'Enter your guess' }).fill('Definitely not the hidden topic');
    await page.getByRole('button', { name: 'Submit guess' }).click();
  }
  await expect(page.getByRole('heading', { name: 'The game is over' })).toBeVisible();
});

test('Mafia teammates are revealed only to Mafia players on their private turn', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Mafia/ }).click();
  await page.getByRole('button', { name: 'Add player' }).click();
  await page.getByRole('button', { name: 'Add player' }).click();
  await page.getByRole('textbox', { name: 'Player name 5' }).fill('Casey');
  await page.getByRole('textbox', { name: 'Player name 6' }).fill('Morgan');
  await page.getByRole('button', { name: 'Start game' }).click();

  let mafiaCards = 0;
  for (let index = 0; index < 6; index += 1) {
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await page.locator('.secret-card').click();
    const revealedRole = (await page.locator('.secret-card').innerText()).trim();

    if (revealedRole === 'Mafia') {
      mafiaCards += 1;
      await expect(page.locator('.mafia-allies')).toBeVisible();
      await expect(page.locator('.mafia-allies span')).not.toBeEmpty();
    } else {
      await expect(page.locator('.mafia-allies')).toHaveCount(0);
    }

    await page.locator('.reveal-card .primary-action').click();
  }

  expect(mafiaCards).toBe(2);
});

test('asks before leaving an active game and keeps the round on cancel', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Outside the Story/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();

  await page.getByRole('button', { name: 'Back' }).click();
  const dialog = page.getByRole('dialog', { name: 'Leave this game?' });
  await expect(dialog).toBeVisible();
  const keepPlaying = dialog.getByRole('button', { name: 'Keep playing' });
  await expect(keepPlaying).toBeFocused();
  await dialog.getByRole('button', { name: 'Keep playing' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();

  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave game' }).click();
  await expect(page.getByRole('heading', { name: 'Players' })).toBeVisible();
});


test('pauses and resumes the discussion timer without losing the current round', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Outside the Story/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  for (let index = 0; index < 4; index += 1) {
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await page.locator('.secret-card').click();
    await page.locator('.reveal-card .primary-action').click();
  }

  await expect(page.getByRole('heading', { name: 'Discuss the clues' })).toBeVisible();
  const timer = page.locator('.timer-ring strong');
  await page.getByRole('button', { name: 'Pause' }).click();
  const dialog = page.getByRole('dialog', { name: 'Game paused' });
  await expect(dialog).toBeVisible();
  const resumeButton = dialog.getByRole('button', { name: 'Resume' });
  const leaveButton = dialog.getByRole('button', { name: 'Leave game' });
  await expect(resumeButton).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(leaveButton).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(resumeButton).toBeFocused();
  const frozenSeconds = await timer.innerText();
  await page.waitForTimeout(1300);
  await expect(timer).toHaveText(frozenSeconds);
  await dialog.getByRole('button', { name: 'Resume' }).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => Number(await timer.innerText())).toBeLessThan(Number(frozenSeconds));
});


test('enables, persists and disables locally generated ambient music', async ({ page }) => {
  await page.goto('/');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  const musicSwitch = page.getByRole('switch', { name: 'Music' });
  await expect(musicSwitch).toHaveAttribute('aria-checked', 'false');
  await musicSwitch.click();
  await expect(musicSwitch).toHaveAttribute('aria-checked', 'true');
  await page.reload();
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  const restoredSwitch = page.getByRole('switch', { name: 'Music' });
  await expect(restoredSwitch).toHaveAttribute('aria-checked', 'true');
  await restoredSwitch.click();
  await expect(restoredSwitch).toHaveAttribute('aria-checked', 'false');
});


test('restores a saved game safely without revealing the previous private role', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Mafia/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: /I’m ready/ }).click();
  await page.locator('.secret-card').click();
  await expect(page.locator('.secret-card')).toBeVisible();
  await page.reload();

  const recoveryDialog = page.getByRole('dialog', { name: 'Continue your last game?' });
  await expect(recoveryDialog).toBeVisible();
  await recoveryDialog.getByRole('button', { name: 'Resume game' }).click();
  await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();
  await expect(page.locator('.secret-card')).toHaveCount(0);

  await page.getByRole('button', { name: /I’m ready/ }).click();
  await expect(page.locator('.secret-card')).toBeVisible();
});


test('sets and remembers a custom round timer for Guess the Word', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Guess the Word/ }).click();

  const duration = page.getByRole('slider', { name: 'Round timer' });
  await expect(duration).toHaveValue('45');
  await duration.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(duration).toHaveValue('75');

  await page.reload();
  await page.getByRole('button', { name: /Guess the Word/ }).click();
  const restoredDuration = page.getByRole('slider', { name: 'Round timer' });
  await expect(restoredDuration).toHaveValue('75');

  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: /I’m ready/ }).click();
  await page.locator('.secret-card').click();
  await page.getByRole('button', { name: 'Hide the word and start the turn' }).click();
  await expect(page.locator('.timer-ring strong')).toHaveText('75');
});


test('freezes the round timer while the leave confirmation is open', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Outside the Story/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  for (let index = 0; index < 4; index += 1) {
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await page.locator('.secret-card').click();
    await page.locator('.reveal-card .primary-action').click();
  }

  const timer = page.locator('.timer-ring strong');
  await expect(page.getByRole('heading', { name: 'Discuss the clues' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  const dialog = page.getByRole('dialog', { name: 'Leave this game?' });
  await expect(dialog).toBeVisible();
  const frozenSeconds = await timer.innerText();
  await page.waitForTimeout(1300);
  await expect(timer).toHaveText(frozenSeconds);

  await dialog.getByRole('button', { name: 'Keep playing' }).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => Number(await timer.innerText())).toBeLessThan(Number(frozenSeconds));
});
