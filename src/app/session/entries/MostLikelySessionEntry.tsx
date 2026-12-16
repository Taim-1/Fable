import type { GameSessionProps, StandardGameFeatures } from '../session-types';
import { StandardGameSession } from '../StandardGameSession';
import { MOST_LIKELY_CONTENT } from '@/data/content-banks/most-likely';

const features: StandardGameFeatures = {
  loadContentBank: async () => MOST_LIKELY_CONTENT,
  rules: {},
};

export default function MostLikelySessionEntry(props: GameSessionProps): JSX.Element {
  if (props.game.id !== 'most-likely') throw new Error('MostLikelySessionEntry received a different game.');
  return <StandardGameSession {...props} features={features} />;
}
