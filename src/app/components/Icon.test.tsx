import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GAMES } from '@/domain/catalog';
import { Icon } from '@/app/components/Icon';

describe('shared FABLE icon set', () => {
  it('renders every game symbol as a decorative vector icon', () => {
    for (const game of GAMES) {
      const { container, unmount } = render(<Icon name={game.id} />);
      const svg = container.querySelector('svg');
      expect(svg).toBeTruthy();
      expect(svg?.getAttribute('viewBox')).toBe('0 0 32 32');
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.querySelector('path, circle, g')).toBeTruthy();
      unmount();
    }
  });

  it('supports shared navigation, action and roster-ordering icons', () => {
    for (const name of ['arrow', 'chevron-up', 'chevron-down', 'settings', 'users', 'home', 'games', 'language', 'profile'] as const) {
      const { container, unmount } = render(<Icon name={name} />);
      const svg = container.querySelector('svg');
      expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.querySelector('path, circle, g')).toBeTruthy();
      unmount();
    }
  });

  it('uses distinct up and down paths for roster reordering', () => {
    const up = render(<Icon name="chevron-up" />);
    expect(up.container.querySelector('path')?.getAttribute('d')).toBe('m6 15 6-6 6 6');
    up.unmount();

    const down = render(<Icon name="chevron-down" />);
    expect(down.container.querySelector('path')?.getAttribute('d')).toBe('m6 9 6 6 6-6');
    down.unmount();
  });
});
