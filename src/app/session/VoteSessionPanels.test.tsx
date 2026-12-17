import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Player } from '@/domain/types';
import { VoteHandoffPanel, VoteTargetPanel } from '@/app/session/VoteSessionPanels';

afterEach(cleanup);

const players: readonly Player[] = [
  { id: 'one', name: 'Player One' },
  { id: 'two', name: 'Player Two' },
  { id: 'three', name: 'Player Three' },
];

describe('VoteSessionPanels', () => {
  it('keeps the handoff private and continues only through the explicit action', () => {
    const onContinue = vi.fn();
    render(
      <VoteHandoffPanel
        stepLabel="Vote · 1/3"
        passLabel="Pass the phone to"
        voterName="Player One"
        privateLabel="Keep this private."
        continueLabel="Continue"
        onContinue={onContinue}
      />,
    );

    expect(screen.getByText('Player One')).toBeTruthy();
    expect(screen.getByText('Keep this private.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('prevents self-targeting when requested and forwards the selected player index', () => {
    const onSelect = vi.fn();
    const onSubmit = vi.fn();
    render(
      <VoteTargetPanel
        eyebrow="Vote · 2/3"
        voterName="Player Two"
        prompt="Choose a player."
        players={players}
        selectedIndex={null}
        disabledIndex={1}
        submitLabel="Submit"
        onSelect={onSelect}
        onSubmit={onSubmit}
      />,
    );

    const playerButtons = screen.getAllByRole('button').filter(button =>
      button.classList.contains('choice') || button.classList.contains('choice selected'),
    );
    expect(playerButtons[1]!.getAttribute('disabled')).not.toBeNull();
    expect((screen.getByRole('button', { name: /Submit/ }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(playerButtons[2]!);
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('allows self-voting when no disabled index is supplied', () => {
    const onSelect = vi.fn();
    render(
      <VoteTargetPanel
        eyebrow="Vote · 1/3"
        voterName="Player One"
        prompt="Choose a player."
        players={players}
        selectedIndex={null}
        submitLabel="Submit"
        onSelect={onSelect}
        onSubmit={vi.fn()}
      />,
    );

    const selfButton = screen.getByRole('button', { name: /Player One/ });
    expect((selfButton as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(selfButton);
    expect(onSelect).toHaveBeenCalledWith(0);
  });
});
