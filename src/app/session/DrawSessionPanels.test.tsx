import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DrawDrawingPanel, DrawReviewPanel } from '@/app/session/DrawSessionPanels';

afterEach(cleanup);

describe('DrawSessionPanels', () => {
  it('forwards canvas snapshots and keeps the finish action available', () => {
    const onSnapshot = vi.fn();
    const onFinish = vi.fn();
    const Board = ({ language, onSnapshot: capture }: { language: 'ar' | 'en' | 'fr' | 'es'; onSnapshot: (image: string) => void }) => (
      <button type="button" onClick={() => capture('data:image/png;base64,AAAA')}>Canvas {language}</button>
    );

    render(
      <DrawDrawingPanel
        eyebrow="Draw · 45s"
        playerName="Player One"
        title="A lighthouse"
        hint="Keep the drawing clear."
        language="en"
        DrawingBoard={Board}
        onSnapshot={onSnapshot}
        finishLabel="Finish"
        onFinish={onFinish}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Canvas en' }));
    expect(onSnapshot).toHaveBeenCalledWith('data:image/png;base64,AAAA');
    fireEvent.click(screen.getByRole('button', { name: /Finish/ }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('shows the drawing preview only when a snapshot exists', () => {
    const onComplete = vi.fn();
    const { container, rerender } = render(
      <DrawReviewPanel
        eyebrow="Result"
        heading="Draw & Guess"
        title="A lighthouse"
        drawingData={null}
        imageAlt="Drawing"
        noLabel="No"
        yesLabel="Yes"
        onComplete={onComplete}
      />,
    );
    expect(container.querySelector('.drawing-preview')).toBeNull();

    rerender(
      <DrawReviewPanel
        eyebrow="Result"
        heading="Draw & Guess"
        title="A lighthouse"
        drawingData="data:image/png;base64,AAAA"
        imageAlt="Drawing"
        noLabel="No"
        yesLabel="Yes"
        onComplete={onComplete}
      />,
    );
    expect(container.querySelector('.drawing-preview')?.getAttribute('src')).toBe('data:image/png;base64,AAAA');

    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(onComplete).toHaveBeenNthCalledWith(1, false);
    expect(onComplete).toHaveBeenNthCalledWith(2, true);
  });
});
