import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ContentCard, ContentItem, Language } from '@/domain/types';
import type { OutsideSelectionId } from '@/data/outside-categories';
import type { StandardGameFeatures } from '@/app/session/session-types';
import { useStandardSessionContent } from '@/app/session/useStandardSessionContent';

afterEach(cleanup);

const item: ContentItem<ContentCard> = {
  id: 'food-one',
  familyId: 'food-one',
  value: {
    title: { ar: 'بيتزا', en: 'Pizza', fr: 'Pizza', es: 'Pizza' },
    prompt: { ar: 'خمن الكلمة', en: 'Guess the word', fr: 'Devine le mot', es: 'Adivina la palabra' },
    category: 'food',
  },
};

function createFeatures(overrides: Partial<StandardGameFeatures> = {}) {
  const allPool = {
    draw: vi.fn().mockResolvedValue({ item, cycle: 2, remaining: 4 }),
    dispose: vi.fn(),
  };
  const outside = {
    categories: [],
    createAllPool: vi.fn(() => allPool),
    getSelectionPackStatus: vi.fn(() => 'complete' as const),
    getStarterBank: vi.fn(() => [item]),
    loadSelectionBank: vi.fn().mockResolvedValue([item]),
    releaseCategoryBank: vi.fn(),
  };
  const features: StandardGameFeatures = {
    loadContentBank: vi.fn().mockResolvedValue([item]),
    rules: {},
    outside,
    ...overrides,
  };
  return { features, allPool, outside };
}

interface HarnessProps {
  readonly gameId: 'word' | 'outside';
  readonly selectedCategory: OutsideSelectionId | null;
  readonly language?: Language;
  readonly features: StandardGameFeatures;
}

function Harness({
  gameId,
  selectedCategory,
  language = 'en',
  features,
}: HarnessProps): JSX.Element {
  const content = useStandardSessionContent({ gameId, selectedCategory, language, features });
  return (
    <div>
      <span data-testid="ready">{String(content.gameBankReady)}</span>
      <span data-testid="outside-ready">{content.outsideReadyCategory ?? 'none'}</span>
      <span data-testid="pack-status">{content.outsidePackStatus}</span>
      <span data-testid="bank-size">{content.categoryBank.length}</span>
      <button type="button" onClick={() => void content.outsideAllPoolRef.current?.draw()}>
        Draw from all
      </button>
    </div>
  );
}

describe('useStandardSessionContent', () => {
  it('loads the regular game bank and marks it ready', async () => {
    const { features } = createFeatures();
    render(<Harness gameId="word" selectedCategory={null} features={features} />);

    await waitFor(() => {
      expect(screen.getByTestId('ready').textContent).toBe('true');
      expect(screen.getByTestId('bank-size').textContent).toBe('1');
    });
    expect(features.loadContentBank).toHaveBeenCalledTimes(1);
  });

  it('loads an Outside category, exposes its pack status, and releases it on unmount', async () => {
    const { features, outside } = createFeatures();
    const view = render(<Harness gameId="outside" selectedCategory="food" features={features} />);

    await waitFor(() => {
      expect(screen.getByTestId('outside-ready').textContent).toBe('food');
      expect(screen.getByTestId('pack-status').textContent).toBe('complete');
      expect(screen.getByTestId('bank-size').textContent).toBe('1');
    });

    view.unmount();
    expect(outside.loadSelectionBank).toHaveBeenCalledWith('food', 'en');
    expect(outside.releaseCategoryBank).toHaveBeenCalledWith('food');
  });

  it('falls back to the curated starter bank when a category pack fails', async () => {
    const { features, outside } = createFeatures({
      outside: {
        categories: [],
        createAllPool: vi.fn(() => ({ draw: vi.fn(), dispose: vi.fn() })),
        getSelectionPackStatus: vi.fn(() => 'missing' as const),
        getStarterBank: vi.fn(() => [item]),
        loadSelectionBank: vi.fn().mockRejectedValue(new Error('pack unavailable')),
        releaseCategoryBank: vi.fn(),
      },
    });
    render(<Harness gameId="outside" selectedCategory="food" features={features} />);

    await waitFor(() => {
      expect(screen.getByTestId('outside-ready').textContent).toBe('food');
      expect(screen.getByTestId('pack-status').textContent).toBe('starter');
      expect(screen.getByTestId('bank-size').textContent).toBe('1');
    });
    expect(outside.getStarterBank).not.toHaveBeenCalled();
  });

  it('creates and disposes the all-category pool while exposing it to the draw flow', async () => {
    const { features, allPool, outside } = createFeatures();
    const view = render(<Harness gameId="outside" selectedCategory="all" features={features} />);

    await waitFor(() => {
      expect(screen.getByTestId('outside-ready').textContent).toBe('all');
      expect(screen.getByTestId('pack-status').textContent).toBe('complete');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Draw from all' }));
    expect(outside.createAllPool).toHaveBeenCalledWith('en');
    expect(allPool.draw).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(allPool.dispose).toHaveBeenCalledTimes(1);
  });
});
