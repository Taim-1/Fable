import type { GameSessionProps, StandardGameFeatures } from '../session-types';
import { StandardGameSession } from '../StandardGameSession';
import { WORD_CONTENT } from '@/data/content-banks/word';

const features: StandardGameFeatures = {
  loadContentBank: async () => WORD_CONTENT,
  rules: {  },
};

export default function WordSessionEntry(props: GameSessionProps): JSX.Element {
  if (props.game.id !== 'word') throw new Error('WordSessionEntry received a different game.');
  return <StandardGameSession {...props} features={features} />;
}
