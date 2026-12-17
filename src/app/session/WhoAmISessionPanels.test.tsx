import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  WhoAnswerPanel,
  WhoGuessPanel,
  WhoQuestionPanel,
  WhoResponsePanel,
} from '@/app/session/WhoAmISessionPanels';

afterEach(cleanup);

describe('WhoAmISessionPanels', () => {
  it('submits a question only when the input contains text', () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    const { rerender } = render(
      <WhoQuestionPanel
        eyebrow="Question 1/5"
        playerName="Player One"
        prompt="Ask a yes-or-no question."
        value=""
        placeholder="Your question"
        submitLabel="Submit"
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );

    expect((screen.getByRole('button', { name: /Submit/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText('Your question'), { target: { value: 'Is it alive?' } });
    expect(onChange).toHaveBeenCalledWith('Is it alive?');

    rerender(
      <WhoQuestionPanel
        eyebrow="Question 1/5"
        playerName="Player One"
        prompt="Ask a yes-or-no question."
        value="Is it alive?"
        placeholder="Your question"
        submitLabel="Submit"
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );
    expect((screen.getByRole('button', { name: /Submit/ }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('maps group yes/no buttons to explicit boolean answers', () => {
    const onAnswer = vi.fn();
    render(
      <WhoAnswerPanel
        eyebrow="Group answer"
        question="Can it fly?"
        prompt="Choose yes or no."
        noLabel="No"
        yesLabel="Yes"
        onAnswer={onAnswer}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(onAnswer).toHaveBeenNthCalledWith(1, false);
    expect(onAnswer).toHaveBeenNthCalledWith(2, true);
  });

  it('keeps the response visually marked as private and advances on request', () => {
    const onContinue = vi.fn();
    const { container } = render(
      <WhoResponsePanel
        eyebrow="Answer 2/5"
        question="Can it fly?"
        responseLabel="Yes"
        continueLabel="Continue"
        onContinue={onContinue}
      />,
    );

    expect(container.querySelector('.private-content')?.textContent).toBe('Yes');
    fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('requires a non-empty final guess before submission', () => {
    const onSubmit = vi.fn();
    render(
      <WhoGuessPanel
        eyebrow="Final guess"
        playerName="Player Two"
        prompt="What is the identity?"
        value=" "
        placeholder="Your answer"
        submitLabel="Submit"
        onChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect((screen.getByRole('button', { name: /Submit/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
