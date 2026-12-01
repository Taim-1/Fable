import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SessionLoadBoundary } from '@/app/components/SessionLoadBoundary';

afterEach(cleanup);

function BrokenGame(): JSX.Element {
  throw new Error('Simulated lazy game chunk failure');
}

describe('SessionLoadBoundary', () => {
  it('renders game content when no loading error occurs', () => {
    render(
      <SessionLoadBoundary
        title="Preparing your game…"
        message="This game could not be loaded."
        backLabel="Back to games"
        onExit={vi.fn()}
      >
        <div>Game ready</div>
      </SessionLoadBoundary>,
    );
    expect(screen.getByText('Game ready')).toBeTruthy();
  });

  it('shows a localized recovery action when a game chunk fails', () => {
    const onExit = vi.fn();
    render(
      <SessionLoadBoundary
        title="Preparing your game…"
        message="This game could not be loaded. Return to the games and try again."
        backLabel="Back to games"
        onExit={onExit}
      >
        <BrokenGame />
      </SessionLoadBoundary>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('This game could not be loaded. Return to the games and try again.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to games' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
