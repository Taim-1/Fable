export interface GamePage<T> {
  readonly pageCount: number;
  readonly activePage: number;
  readonly items: readonly T[];
}

/**
 * Split the approved game catalogue into fixed pages.
 * The NightVerse home screen shows four games per page on desktop.
 */
export function paginateGames<T>(
  games: readonly T[],
  requestedPage: number,
  pageSize = 4,
): GamePage<T> {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new RangeError('pageSize must be a positive integer');
  }

  const pageCount = Math.max(1, Math.ceil(games.length / pageSize));
  const normalizedPage = Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 0;
  const activePage = Math.min(Math.max(0, normalizedPage), pageCount - 1);
  const start = activePage * pageSize;

  return {
    pageCount,
    activePage,
    items: games.slice(start, start + pageSize),
  };
}
