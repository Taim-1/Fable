import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OutsideDiscussionPanel, OutsiderGuessPanel } from '@/app/session/OutsideSessionPanels';

afterEach(cleanup);

describe('OutsideSessionPanels', () => {
  it('starts voting from the discussion panel', () => {
    const onStartVoting = vi.fn();
    render(
      <OutsideDiscussionPanel
        eyebrow="Secret topic"
        heading="Secret topic"
        description="Discuss before voting."
        voteLabel="Vote"
        onStartVoting={onStartVoting}
      />,
    );

    expect(screen.getByText('Discuss before voting.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Vote/ }));
    expect(onStartVoting).toHaveBeenCalledTimes(1);
  });

  it('keeps the outsider guess controlled and prevents blank submission', () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    const { rerender } = render(
      <OutsiderGuessPanel
        eyebrow="Outside the Story"
        playerName="Player Three"
        prompt="Guess the secret word."
        value=" "
        placeholder="Your answer"
        submitLabel="Submit"
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );

    expect((screen.getByRole('button', { name: /Submit/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText('Your answer'), { target: { value: 'pizza' } });
    expect(onChange).toHaveBeenCalledWith('pizza');

    rerender(
      <OutsiderGuessPanel
        eyebrow="Outside the Story"
        playerName="Player Three"
        prompt="Guess the secret word."
        value="pizza"
        placeholder="Your answer"
        submitLabel="Submit"
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );

    expect((screen.getByRole('button', { name: /Submit/ }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
