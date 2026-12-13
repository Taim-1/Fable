import type { GameSessionProps, StandardGameFeatures } from '../session-types';
import { StandardGameSession } from '../StandardGameSession';
import { WORD_CHAIN_CONTENT } from '@/data/content-banks/word-chain';
import * as gameRules from '@/games/word-chain/rules';

const features: StandardGameFeatures = {
  loadContentBank: async () => WORD_CHAIN_CONTENT,
  rules: { wordChain: gameRules },
};

export default function WordChainSessionEntry(props: GameSessionProps): JSX.Element {
  if (props.game.id !== 'word-chain') throw new Error('WordChainSessionEntry received a different game.');
  return <StandardGameSession {...props} features={features} />;
}
