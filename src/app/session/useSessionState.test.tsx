import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { clearSessionState, useSessionState } from '@/app/session/useSessionState';

function Counter({ sessionId }: { readonly sessionId: string }): JSX.Element {
  const [count, setCount] = useSessionState(sessionId, 'counter', 0);
  return <button type="button" onClick={() => setCount(value => value + 1)}>{count}</button>;
}

afterEach(() => { cleanup(); localStorage.clear(); });

describe('session checkpoint state', () => {
  it('restores a saved state after the session component is mounted again', () => {
    const first = render(<Counter sessionId="session-one"/>);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('2');
    first.unmount();

    render(<Counter sessionId="session-one"/>);
    expect(screen.getByRole('button').textContent).toBe('2');
  });

  it('isolates checkpoints by session id and clears one session safely', () => {
    const first = render(<Counter sessionId="session-one"/>);
    fireEvent.click(screen.getByRole('button'));
    first.unmount();
    const second = render(<Counter sessionId="session-two"/>);
    expect(screen.getByRole('button').textContent).toBe('0');
    second.unmount();

    clearSessionState('session-one');
    render(<Counter sessionId="session-one"/>);
    expect(screen.getByRole('button').textContent).toBe('0');
  });
});
