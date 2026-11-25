import { expect, test, type Page } from '@playwright/test';



async function completeOutsideClueTurns(page: Page): Promise<void> {
  const players = ['Alex', 'Sam', 'Jordan', 'Taylor'];
  for (let index = 0; index < players.length; index += 1) {
    const player = players[index];
    if (player === undefined) throw new Error('Missing expected clue player.');

    await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();
    await expect(page.getByText(player, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await expect(page.getByRole('heading', {
      name: 'Give one short clue about the topic. Do not say the topic itself.',
    })).toBeVisible();
    await page.getByRole('button', {
      name: index === players.length - 1 ? 'Discuss the clues' : 'Next turn',
    }).click();
  }
}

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
  await expect(page.locator('.game-tile .tile-art-image')).toHaveCount(4);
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
  await page.getByTestId('language-select').selectOption('ar');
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


test('loads the FABLE mark and four distinct high-detail offline game illustrations', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.home-brand h1')).toHaveText('FABLE');
  await expect.poll(() => page.locator('.home-brand').evaluate(element => getComputedStyle(element).flexDirection)).toBe('column');
  const emblem = page.locator('.home-brand img');
  await expect(emblem).toHaveCount(1);
  await expect.poll(() => emblem.evaluate(node => {
    const image = node as HTMLImageElement;
    return image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
  })).toBe(true);

  const gameArt = page.locator('.game-tile .tile-art-image');
  await expect(gameArt).toHaveCount(4);
  const backgrounds = await gameArt.evaluateAll(nodes =>
    nodes.map(node => ({
      image: getComputedStyle(node).backgroundImage,
      position: getComputedStyle(node).backgroundPosition,
    })),
  );
  const expectedPositions = ['0% 0%', '100% 0%', '0% 100%', '100% 100%'];
  backgrounds.forEach((art, index) => {
    expect(art.image).toContain('fable-game-art-atlas.webp');
    expect(art.position).toBe(expectedPositions[index]);
  });

  const artResponse = await page.evaluate(async () => {
    const response = await fetch('/games/fable-game-art-atlas.webp');
    const bytes = await response.arrayBuffer();
    return {
      ok: response.ok,
      type: response.headers.get('content-type'),
      size: bytes.byteLength,
    };
  });
  expect(artResponse.ok).toBe(true);
  expect(artResponse.type).toContain('image/webp');
  expect(artResponse.size).toBeGreaterThan(10000);

  const logoSource = await page.locator('.home-brand img').getAttribute('src');
  expect(logoSource).toBe('/brand/fable-mark.svg');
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

  await completeOutsideClueTurns(page);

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

  await completeOutsideClueTurns(page);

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

  await completeOutsideClueTurns(page);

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


test('localizes the About screen, navigation and accessibility labels in all four languages', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();

  const language = page.getByTestId('language-select');
  const locales = [
    {
      code: 'fr',
      navigation: 'Navigation principale',
      settings: 'Réglages',
      more: 'Plus',
      repository: 'Dépôt GitHub',
      apk: 'Télécharger l’APK Android',
      release: 'Notes de version sur GitHub',
      home: 'Accueil FABLE',
    },
    {
      code: 'es',
      navigation: 'Navegación principal',
      settings: 'Ajustes',
      more: 'Más',
      repository: 'Repositorio de GitHub',
      apk: 'Descargar APK para Android',
      release: 'Notas de la versión en GitHub',
      home: 'Inicio de FABLE',
    },
    {
      code: 'ar',
      navigation: 'التنقل الرئيسي',
      settings: 'الإعدادات',
      more: 'المزيد',
      repository: 'مستودع GitHub',
      apk: 'تنزيل APK للأندرويد',
      release: 'ملاحظات الإصدار على GitHub',
      home: 'FABLE، الرئيسية',
    },
  ];

  for (const locale of locales) {
    await language.selectOption(locale.code);
    await expect(page.locator('html')).toHaveAttribute('lang', locale.code);
    await expect(page.getByRole('navigation', { name: locale.navigation })).toBeVisible();
    await page.locator('.bottom-nav').getByRole('button', { name: locale.more }).click();

    const about = page.locator('.about-card');
    await expect(about.getByRole('link', { name: new RegExp(locale.repository) })).toBeVisible();
    await expect(about.getByRole('link', { name: new RegExp(locale.apk) })).toBeVisible();
    await expect(about.getByRole('link', { name: new RegExp(locale.release) })).toBeVisible();
    await expect(about).not.toContainText('Download Android APK');

    await page.locator('.bottom-nav').getByRole('button', { name: locale.settings }).click();
    await expect(page.locator('.brand-lockup')).toHaveAttribute('aria-label', locale.home);
  }
});

test('advances to the next player after every Guess the Word turn and resets the timer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Guess the Word/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  await page.getByRole('button', { name: /I’m ready/ }).click();
  await page.locator('.secret-card').click();
  await page.getByRole('button', { name: 'Hide the word and start the turn' }).click();
  await expect(page.getByText('Team A · Alex')).toBeVisible();
  await page.getByRole('button', { name: 'Correct' }).click();

  await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();
  await expect(page.getByText('Sam')).toBeVisible();
  await expect(page.getByText('Round 1 · Team B')).toBeVisible();

  await page.getByRole('button', { name: /I’m ready/ }).click();
  await page.locator('.secret-card').click();
  await page.getByRole('button', { name: 'Hide the word and start the turn' }).click();
  await expect(page.getByText('Team B · Sam')).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();

  await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();
  await expect(page.getByText('Jordan')).toBeVisible();
  await expect(page.getByText('Round 1 · Team A')).toBeVisible();
});


test('links to the installable FABLE Android app build', async ({ page }) => {
  await page.goto('/');
  await page.locator('.bottom-nav').getByRole('button', { name: 'More' }).click();
  await expect(page.locator('.about-card').getByRole('link', { name: 'Download Android APK' }))
    .toHaveAttribute('href', 'https://github.com/Taim-1/Fable/releases/download/fable-preview/FABLE.apk');
});


test('uses bundled Inter and Cairo fonts without external font requests', async ({ page }) => {
  await page.goto('/');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  await page.getByTestId('language-select').selectOption('ar');

  const fonts = await page.evaluate(async () => {
    await document.fonts.load('600 16px "Cairo"');
    await document.fonts.load('500 16px "Inter Variable"');
    await document.fonts.ready;
    return {
      cairo: document.fonts.check('600 16px "Cairo"'),
      inter: document.fonts.check('500 16px "Inter Variable"'),
    };
  });

  expect(fonts.cairo).toBe(true);
  expect(fonts.inter).toBe(true);
  await expect(page.locator('.fable-app')).toHaveAttribute('dir', 'rtl');
});


test('restores an Outside the Story clue pass safely at the correct player', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Outside the Story/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();

  for (let index = 0; index < 4; index += 1) {
    await page.getByRole('button', { name: /I’m ready/ }).click();
    await page.locator('.secret-card').click();
    await page.locator('.reveal-card .primary-action').click();
  }

  await page.getByRole('button', { name: /I’m ready/ }).click();
  await page.reload();

  const recovery = page.getByRole('dialog', { name: 'Continue your last game?' });
  await expect(recovery).toBeVisible();
  await recovery.getByRole('button', { name: 'Resume game' }).click();
  await expect(page.getByRole('heading', { name: 'Pass the phone to' })).toBeVisible();
  await expect(page.getByText('Alex', { exact: true })).toBeVisible();
  await expect(page.locator('.secret-card')).toHaveCount(0);
});


test('persists practical accessibility modes and applies them to the interface', async ({ page }) => {
  await page.goto('/');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();

  const settings = [
    ['Reduce motion', 'data-reduce-motion'],
    ['High contrast', 'data-high-contrast'],
    ['Larger interface', 'data-large-ui'],
    ['Reduce transparency', 'data-reduced-transparency'],
  ];

  for (const [label, attribute] of settings) {
    const control = page.getByRole('switch', { name: label });
    await expect(control).toHaveAttribute('aria-checked', 'false');
    await control.click();
    await expect(control).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.fable-app')).toHaveAttribute(attribute, 'true');
  }

  await page.reload();
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  for (const [label, attribute] of settings) {
    await expect(page.getByRole('switch', { name: label })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.fable-app')).toHaveAttribute(attribute, 'true');
  }
});

test('persists the independent ambient audio level', async ({ page }) => {
  await page.goto('/');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();

  const ambient = page.getByRole('slider', { name: 'Ambient level' });
  await expect(ambient).toHaveValue('0.55');
  await ambient.focus();
  await page.keyboard.press('ArrowRight');
  await expect(ambient).toHaveValue('0.6');
  await expect(page.getByText('60%', { exact: true })).toBeVisible();

  await page.reload();
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('slider', { name: 'Ambient level' })).toHaveValue('0.6');
  await expect(page.getByText('60%', { exact: true })).toBeVisible();
});


test('persists performance profiles and applies battery-saver visual reductions', async ({ page }) => {
  await page.goto('/');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();

  const profile = page.getByRole('combobox', { name: 'Performance profile' });
  await expect(profile).toHaveValue('automatic');
  await profile.selectOption('battery-saver');
  await expect(page.locator('.fable-app')).toHaveAttribute('data-performance-mode', 'battery-saver');

  await page.reload();
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('combobox', { name: 'Performance profile' })).toHaveValue('battery-saver');
  await expect(page.locator('.fable-app')).toHaveAttribute('data-performance-mode', 'battery-saver');

  await profile.selectOption('balanced');
  await expect(page.locator('.fable-app')).toHaveAttribute('data-performance-mode', 'balanced');
});


test('renders the themed particle layer and lets the player disable it', async ({ page }) => {
  await page.goto('/');
  const particles = page.getByTestId('ambient-particles');
  await expect(particles).toBeVisible();
  await expect(particles).toHaveAttribute('data-active', 'true');
  await expect(particles).toHaveAttribute('data-renderer', /^(webgl2|canvas2d|none)$/);

  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  const particleSwitch = page.getByRole('switch', { name: 'Ambient particles' });
  await expect(particleSwitch).toHaveAttribute('aria-checked', 'true');
  await particleSwitch.click();
  await expect(particleSwitch).toHaveAttribute('aria-checked', 'false');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Home' }).click();
  await expect(particles).toHaveAttribute('data-active', 'false');

  await page.reload();
  await page.locator('.bottom-nav').getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('switch', { name: 'Ambient particles' })).toHaveAttribute('aria-checked', 'false');
  await page.locator('.bottom-nav').getByRole('button', { name: 'Home' }).click();
  await expect(page.getByTestId('ambient-particles')).toHaveAttribute('data-active', 'false');
});

test('uses the correct premium art quadrant in setup and live play screens', async ({ page }) => {
  const games = [
    { label: /Mafia/, position: '0% 0%', heading: 'game-heading--crimson', screen: 'game-screen--crimson' },
    { label: /Outside the Story/, position: '100% 0%', heading: 'game-heading--gold', screen: 'game-screen--gold' },
    { label: /Who Am I/, position: '0% 100%', heading: 'game-heading--violet', screen: 'game-screen--violet' },
    { label: /Guess the Word/, position: '100% 100%', heading: 'game-heading--blue', screen: 'game-screen--blue' },
  ];

  await page.goto('/');
  for (const game of games) {
    await page.getByRole('button', { name: game.label }).click();
    const headingArt = page.locator('.setup-screen .game-heading-art');
    await expect(page.locator('.setup-screen .game-heading')).toHaveClass(new RegExp(game.heading));
    await expect.poll(() => headingArt.evaluate(node => getComputedStyle(node).backgroundImage))
      .toContain('fable-game-art-atlas.webp');
    await expect.poll(() => headingArt.evaluate(node => getComputedStyle(node).backgroundPosition))
      .toBe(game.position);
    await page.getByRole('button', { name: 'Back' }).click();
  }

  await page.getByRole('button', { name: /Outside the Story/ }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.locator('.game-screen')).toHaveClass(/game-screen--gold/);
  const liveArtwork = page.locator('.game-screen .game-heading-art');
  await expect(page.locator('.game-screen .game-heading')).toHaveClass(/game-heading--gold/);
  await expect(liveArtwork).toHaveCSS('background-image', /fable-game-art-atlas\.webp/);
  await expect(liveArtwork).toHaveCSS('background-position', '100% 0%');
  await expect(page.locator('.game-screen .play-card')).toBeVisible();
  await expect.poll(() => page.locator('.game-screen .play-card').evaluate(node =>
    getComputedStyle(node, '::before').backgroundImage,
  )).toContain('fable-game-art-atlas.webp');
});


test('renders the Three.js cinematic world on the hub and in game setup', async ({ page }) => {
  await page.goto('/');
  const hubWorld = page.locator('.home-hero .cinematic-world');
  await expect(hubWorld).toHaveAttribute('data-variant', 'hub');
  await expect(hubWorld).toHaveAttribute('data-ready', 'true');
  await expect(hubWorld).toHaveAttribute('data-renderer', /threejs|fallback/);

  await page.getByRole('button', { name: /Mafia/ }).click();
  const gameWorld = page.locator('.setup-screen .cinematic-world');
  await expect(gameWorld).toHaveAttribute('data-variant', 'mafia');
  await expect(gameWorld).toHaveAttribute('data-ready', 'true');
  await expect(gameWorld).toHaveAttribute('data-renderer', /threejs|fallback/);
});
