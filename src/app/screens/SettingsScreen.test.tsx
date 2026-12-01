import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { SettingsScreen } from '@/app/screens/SettingsScreen';
import { messages } from '@/i18n/messages';
import type { Language, Preferences } from '@/domain/types';

afterEach(cleanup);

const preferences = (language: Language): Preferences => ({
  language,
  theme: 'aurora',
  orientation: 'auto',
  sound: true,
  reducedMotion: false,
});

describe('SettingsScreen orientation', () => {
  it.each([
    ['ar', 'عمودي', 'أفقي', 'تلقائي'],
    ['en', 'Portrait', 'Landscape', 'Auto'],
    ['fr', 'Vertical', 'Horizontal', 'Auto'],
    ['es', 'Vertical', 'Horizontal', 'Auto'],
  ] as const)('shows exactly the three localized orientation modes in %s', (language, portrait, landscape, auto) => {
    const onChange = vi.fn();
    render(
      <SettingsScreen
        preferences={preferences(language)}
        copy={messages[language]}
        onChange={onChange}
        onBack={vi.fn()}
      />,
    );

    const orientation = screen.getByRole('group', { name: messages[language].orientation });
    expect(within(orientation).getAllByRole('button')).toHaveLength(3);
    const portraitButton = within(orientation).getByRole('button', { name: new RegExp(portrait) });
    const landscapeButton = within(orientation).getByRole('button', { name: new RegExp(landscape) });
    const autoButton = within(orientation).getByRole('button', { name: new RegExp(auto) });
    expect(portraitButton).toBeTruthy();
    expect(landscapeButton).toBeTruthy();
    expect(autoButton).toBeTruthy();

    fireEvent.click(landscapeButton);
    expect(onChange).toHaveBeenCalledWith({ orientation: 'landscape' });
  });

  it.each([
    ['ar', 'تجربتك'],
    ['en', 'YOUR EXPERIENCE'],
    ['fr', 'VOTRE EXPÉRIENCE'],
    ['es', 'TU EXPERIENCIA'],
  ] as const)('localizes the settings heading in %s', (language, label) => {
    render(
      <SettingsScreen
        preferences={preferences(language)}
        copy={messages[language]}
        onChange={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText('FABLE · ' + label)).toBeTruthy();
  });

  it('updates the app language using the four supported language choices', () => {
    const onChange = vi.fn();
    render(
      <SettingsScreen
        preferences={preferences('en')}
        copy={messages.en}
        onChange={onChange}
        onBack={vi.fn()}
      />,
    );

    const language = screen.getByRole('combobox', { name: messages.en.language });
    expect(within(language).getAllByRole('option')).toHaveLength(4);
    fireEvent.change(language, { target: { value: 'fr' } });
    expect(onChange).toHaveBeenCalledWith({ language: 'fr' });
  });
});
