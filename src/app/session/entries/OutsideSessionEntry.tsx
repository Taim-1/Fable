import type { GameSessionProps, StandardGameFeatures } from '../session-types';
import { StandardGameSession } from '../StandardGameSession';
import * as outsideRules from '@/games/outside/rules';
import { OUTSIDE_CATEGORIES } from '@/data/outside-categories';
import { OUTSIDE_CONTENT } from '@/data/content-banks/outside';
import { OutsideAllPool } from '@/core/outside-all-pool';
import {
  getOutsideSelectionPackStatus,
  getOutsideStarterBank,
  loadOutsideCategoryBank,
  loadOutsideSelectionBank,
  releaseOutsideCategoryBank,
} from '@/data/outside-loader';

const features: StandardGameFeatures = {
  loadContentBank: async () => OUTSIDE_CONTENT,
  rules: { outside: outsideRules },
  outside: {
    categories: OUTSIDE_CATEGORIES,
    createAllPool: (language) => new OutsideAllPool({
      batchSize: 12,
      cacheSize: 2,
      loadCategory: (category) => loadOutsideCategoryBank(category, language),
    }),
    getSelectionPackStatus: getOutsideSelectionPackStatus,
    getStarterBank: getOutsideStarterBank,
    loadSelectionBank: loadOutsideSelectionBank,
    releaseCategoryBank: releaseOutsideCategoryBank,
  },
};

export default function OutsideSessionEntry(props: GameSessionProps): JSX.Element {
  if (props.game.id !== 'outside') throw new Error('OutsideSessionEntry received a different game.');
  return <StandardGameSession {...props} features={features} />;
}
