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
    ['ar', 'عمودي دائماً', 'أفقي دائماً', 'حسب اتجاه الجهاز'],
    ['en', 'Always portrait', 'Always landscape', 'Follow device orientation'],
    ['fr', 'Toujours portrait', 'Toujours paysage', 'Selon l’orientation de l’appareil'],
    ['es', 'Siempre vertical', 'Siempre horizontal', 'Según la orientación del dispositivo'],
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

    const orientation = screen.getByRole('combobox', { name: messages[language].orientation });
    expect(within(orientation).getAllByRole('option')).toHaveLength(3);
    expect(within(orientation).getByRole('option', { name: portrait })).toBeTruthy();
    expect(within(orientation).getByRole('option', { name: landscape })).toBeTruthy();
    expect(within(orientation).getByRole('option', { name: auto })).toBeTruthy();

    fireEvent.change(orientation, { target: { value: 'landscape' } });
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
