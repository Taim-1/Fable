import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  PrivateRevealConfirmPanel,
  PrivateRevealPanel,
  SessionHandoffPanel,
  SessionIntroPanel,
} from '@/app/session/SessionFlowPanels';

afterEach(cleanup);

describe('SessionFlowPanels', () => {
  it('renders intro content and optional Outside status without owning session state', () => {
    const onStart = vi.fn();
    render(
      <SessionIntroPanel
        eyebrow="Round · 1"
        gameName="Outside the Story"
        description="Find the outsider."
        note="Used words do not repeat."
        statusClassName="outside-pack-status outside-pack-status--loading"
        statusMessage="Checking the word packs."
        startLabel="Start"
        onStart={onStart}
      />,
    );

    expect(screen.getByRole('status').textContent).toBe('Checking the word packs.');
    fireEvent.click(screen.getByRole('button', { name: /Start/ }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('hands the phone to the correct player before reveal', () => {
    const onReveal = vi.fn();
    render(
      <SessionHandoffPanel
        stepLabel="Word · 2/4"
        passLabel="Pass the phone to"
        playerName="Player Two"
        privateLabel="Keep this private."
        revealLabel="Reveal card"
        onReveal={onReveal}
      />,
    );

    expect(screen.getByText('Player Two')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reveal card/ }));
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('requires the explicit privacy confirmation action before reveal', () => {
    const onConfirm = vi.fn();
    render(
      <PrivateRevealConfirmPanel
        gameName="Word Chain"
        playerName="Player One"
        description="Make sure the screen is private."
        revealActionLabel="Show my card"
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText('Make sure the screen is private.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show my card' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('marks the private value and hide hint, then continues only when requested', () => {
    const onContinue = vi.fn();
    const { container } = render(
      <PrivateRevealPanel
        eyebrow="Secret topic"
        playerName="Player Three"
        privateValue="hidden-word"
        privateLabel="Keep this private."
        autoHideHint="This card hides automatically."
        continueLabel="Next"
        onContinue={onContinue}
      />,
    );

    expect(container.querySelector('.private-content')?.textContent).toBe('hidden-word');
    expect(container.querySelector('.private-card-auto-hide')?.textContent).toBe('This card hides automatically.');
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
