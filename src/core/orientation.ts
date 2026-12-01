import type { GameId, OrientationMode } from '@/domain/types';

/**
 * Keep the app portrait-first while giving the drawing canvas the room it needs.
 * The caller restores the user's selected orientation when the drawing session ends.
 */
export function resolveScreenOrientation(
  preferred: OrientationMode,
  activeGame: GameId | null,
): OrientationMode {
  return activeGame === 'draw' ? 'landscape' : preferred;
}
