import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { ContentCard, ContentItem, GameDefinition, Language } from '@/domain/types';
import type { OutsideCategoryPackStatus } from '@/data/outside-loader';
import { UniquePool } from '@/core/unique-pool';
import type { OutsideAllPoolLike, StandardGameFeatures } from '@/app/session/session-types';
import type { OutsideSelectionId } from '@/data/outside-categories';

interface UseStandardSessionContentOptions {
  readonly gameId: GameDefinition['id'];
  readonly selectedCategory: OutsideSelectionId | null;
  readonly language: Language;
  readonly features: StandardGameFeatures;
}

export interface StandardSessionContent {
  readonly categoryBank: readonly ContentItem<ContentCard>[];
  readonly pool: UniquePool<ContentCard>;
  readonly gameBankReady: boolean;
  readonly outsideReadyCategory: OutsideSelectionId | null;
  readonly outsidePackStatus: OutsideCategoryPackStatus;
  readonly refreshAllPackStatus: () => void;
  readonly outsideAllPoolRef: MutableRefObject<OutsideAllPoolLike | null>;
}

export function useStandardSessionContent({
  gameId,
  selectedCategory,
  language,
  features,
}: UseStandardSessionContentOptions): StandardSessionContent {
  const [outsideCategoryBank, setOutsideCategoryBank] = useState<readonly ContentItem<ContentCard>[]>([]);
  const [outsideReadyCategory, setOutsideReadyCategory] = useState<OutsideSelectionId | null>(null);
  const [outsidePackStatus, setOutsidePackStatus] = useState<OutsideCategoryPackStatus>('loading');
  const [gameBank, setGameBank] = useState<readonly ContentItem<ContentCard>[]>([]);
  const [gameBankReady, setGameBankReady] = useState(gameId === 'outside');
  const outsideAllPoolRef = useRef<OutsideAllPoolLike | null>(null);

  const bank = gameId === 'outside' ? outsideCategoryBank : gameBank;
  const categoryBank = useMemo(
    () => gameId === 'outside' && selectedCategory && selectedCategory !== 'all'
      ? bank.filter(item => item.value.category === selectedCategory)
      : bank,
    [bank, gameId, selectedCategory],
  );
  const pool = useMemo(
    () => new UniquePool<ContentCard>(gameId, gameId === 'outside' ? (selectedCategory ?? 'unselected') : undefined),
    [gameId, selectedCategory],
  );

  useEffect(() => {
    let active = true;
    if (gameId === 'outside') {
      setGameBank([]);
      setGameBankReady(true);
      return () => {
        active = false;
      };
    }

    setGameBank([]);
    setGameBankReady(false);
    void features.loadContentBank()
      .then(items => {
        if (active) {
          setGameBank(items);
          setGameBankReady(true);
        }
      })
      .catch(() => {
        if (active) {
          setGameBank([]);
          setGameBankReady(true);
        }
      });

    return () => {
      active = false;
    };
  }, [gameId, features.loadContentBank]);

  const refreshAllPackStatus = useCallback(() => {
    setOutsidePackStatus(features.outside!.getSelectionPackStatus('all'));
  }, [features.outside]);

  useEffect(() => {
    if (gameId !== 'outside' || !selectedCategory) {
      outsideAllPoolRef.current?.dispose();
      outsideAllPoolRef.current = null;
      setOutsideReadyCategory(null);
      setOutsidePackStatus('loading');
      setOutsideCategoryBank([]);
      return;
    }

    if (selectedCategory === 'all') {
      outsideAllPoolRef.current?.dispose();
      const allPool = features.outside!.createAllPool(language);
      outsideAllPoolRef.current = allPool;
      setOutsideCategoryBank([]);
      setOutsidePackStatus(features.outside!.getSelectionPackStatus('all'));
      setOutsideReadyCategory('all');

      return () => {
        allPool.dispose();
        if (outsideAllPoolRef.current === allPool) outsideAllPoolRef.current = null;
      };
    }

    outsideAllPoolRef.current?.dispose();
    outsideAllPoolRef.current = null;
    let active = true;
    setOutsidePackStatus('loading');

    void features.outside!.loadSelectionBank(selectedCategory, language)
      .then(items => {
        if (active) {
          setOutsideCategoryBank(items);
          setOutsidePackStatus(features.outside!.getSelectionPackStatus(selectedCategory));
          setOutsideReadyCategory(selectedCategory);
        }
      })
      .catch(() => {
        if (!active) return;
        const fallback = features.outside!.getStarterBank(selectedCategory, language);
        setOutsideCategoryBank(fallback);
        setOutsidePackStatus('starter');
        setOutsideReadyCategory(selectedCategory);
      });

    return () => {
      active = false;
      features.outside!.releaseCategoryBank(selectedCategory);
    };
  }, [gameId, selectedCategory, language]);

  return {
    categoryBank,
    pool,
    gameBankReady,
    outsideReadyCategory,
    outsidePackStatus,
    refreshAllPackStatus,
    outsideAllPoolRef,
  };
}
