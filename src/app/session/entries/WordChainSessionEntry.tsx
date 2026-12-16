import type { GameSessionProps, StandardGameFeatures } from '../session-types';
import { StandardGameSession } from '../StandardGameSession';
import { WORD_CHAIN_CONTENT } from '@/data/content-banks/word-chain';

const features: StandardGameFeatures = {
  loadContentBank: async () => WORD_CHAIN_CONTENT,
  rules: {},
};

export default function WordChainSessionEntry(props: GameSessionProps): JSX.Element {
  if (props.game.id !== 'word-chain') throw new Error('WordChainSessionEntry received a different game.');
  return <StandardGameSession {...props} features={features} />;
}
