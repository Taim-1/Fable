import type { GameId, OrientationMode } from '@/domain/types';

/**
 * Respect the app-wide preference. Draw & Guess only switches to landscape
 * when the player explicitly chooses it in the game's setup screen.
 */
export function resolveScreenOrientation(
  preferred: OrientationMode,
  activeGame: GameId | null,
  landscapeForDraw = false,
): OrientationMode {
  return activeGame === 'draw' && landscapeForDraw ? 'landscape' : preferred;
}
