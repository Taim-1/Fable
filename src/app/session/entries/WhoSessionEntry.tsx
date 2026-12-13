import type { GameSessionProps, StandardGameFeatures } from '../session-types';
import { StandardGameSession } from '../StandardGameSession';
import { WHO_CONTENT } from '@/data/content-banks/who';
import * as gameRules from '@/games/who/rules';

const features: StandardGameFeatures = {
  loadContentBank: async () => WHO_CONTENT,
  rules: { who: gameRules },
};

export default function WhoSessionEntry(props: GameSessionProps): JSX.Element {
  if (props.game.id !== 'who') throw new Error('WhoSessionEntry received a different game.');
  return <StandardGameSession {...props} features={features} />;
}
