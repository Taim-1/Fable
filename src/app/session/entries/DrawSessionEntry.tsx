import type { GameSessionProps, StandardGameFeatures } from '../session-types';
import { StandardGameSession } from '../StandardGameSession';
import { DRAW_CONTENT } from '@/data/content-banks/draw';
import { DrawingBoard } from '../draw/DrawingBoard';

const features: StandardGameFeatures = {
  loadContentBank: async () => DRAW_CONTENT,
  rules: {},
  DrawingBoard,
};

export default function DrawSessionEntry(props: GameSessionProps): JSX.Element {
  if (props.game.id !== 'draw') throw new Error('DrawSessionEntry received a different game.');
  return <StandardGameSession {...props} features={features} />;
}
