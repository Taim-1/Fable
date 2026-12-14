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
      unmount();
    }
  });

  it('supports the shared navigation and action icons', () => {
    for (const name of ['arrow', 'chevron-up', 'chevron-down', 'settings', 'users', 'home', 'games', 'language', 'profile'] as const) {
      const { container, unmount } = render(<Icon name={name} />);
      expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24');
      unmount();
    }
  });
});
