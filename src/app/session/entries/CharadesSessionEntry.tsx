import type { GameSessionProps, StandardGameFeatures } from '../session-types';
import { StandardGameSession } from '../StandardGameSession';
import { CHARADES_CONTENT } from '@/data/content-banks/charades';

const features: StandardGameFeatures = {
  loadContentBank: async () => CHARADES_CONTENT,
  rules: {},
};

export default function CharadesSessionEntry(props: GameSessionProps): JSX.Element {
  if (props.game.id !== 'charades') throw new Error('CharadesSessionEntry received a different game.');
  return <StandardGameSession {...props} features={features} />;
}
