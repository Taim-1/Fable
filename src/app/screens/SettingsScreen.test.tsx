import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SettingsScreen } from '@/app/screens/SettingsScreen';
import { messages } from '@/i18n/messages';
import type { Language, Preferences } from '@/domain/types';

afterEach(cleanup);

const preferences = (language: Language): Preferences => ({
  language,
  theme: 'nebula',
  orientation: 'auto',
  performanceMode: 'automatic',
  sound: true,
  haptics: true,
  masterVolume: 0.8,
  musicVolume: 0.24,
  effectsVolume: 0.72,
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

  it('exposes all ten localized themes and changes the selected theme', () => {
    const onChange = vi.fn();
    render(
      <SettingsScreen
        preferences={preferences('en')}
        copy={messages.en}
        onChange={onChange}
        onBack={vi.fn()}
      />,
    );

    const themeGroup = screen.getByRole('group', { name: messages.en.theme });
    const themeButtons = within(themeGroup).getAllByRole('button');
    expect(themeButtons).toHaveLength(10);
    fireEvent.click(within(themeGroup).getByRole('button', { name: 'Frost' }));
    expect(onChange).toHaveBeenCalledWith({ theme: 'frost' });
  });

  it('shows the Audiala source credit only when trusted place-pack metadata is present', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => ({
        category: 'places',
        attributions: [{
          source: 'Audiala Places',
          license: 'CC BY 4.0',
          repository: 'https://github.com/audiala/open-data',
          pinnedCommit: '642436da66ccd372c858adc863aea49ca85b0999',
          text: 'Data by Audiala — audiala.com',
        }],
      }),
    }) as Response);

    try {
      render(
        <SettingsScreen
          preferences={preferences('ar')}
          copy={messages.ar}
          onChange={vi.fn()}
          onBack={vi.fn()}
        />,
      );
      expect(await screen.findByText('مصدر بيانات الأماكن')).toBeTruthy();
      expect(screen.getByText('Data by Audiala — audiala.com')).toBeTruthy();
      expect(screen.getByText(/ترخيص المشاع الإبداعي/)).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('does not show a third-party credit when the Places pack contains no attribution', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => ({ category: 'places', count: 0, items: [] }),
    }) as Response);
    try {
      render(
        <SettingsScreen
          preferences={preferences('en')}
          copy={messages.en}
          onChange={vi.fn()}
          onBack={vi.fn()}
        />,
      );
      await waitFor(() => expect(screen.queryByText('Place data source')).toBeNull());
    } finally {
      vi.unstubAllGlobals();
    }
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
