import type { GameId } from '@/domain/types';

export type IconName = GameId | 'arrow' | 'chevron-up' | 'chevron-down' | 'settings' | 'users' | 'home' | 'games' | 'language' | 'profile';

interface IconProps {
  readonly name: IconName;
  readonly className?: string;
}

/** One accessible, consistently-stroked icon set for FABLE's interface and game catalogue. */
export function Icon({ name, className }: IconProps): JSX.Element {
  const viewBox: '0 0 24 24' | '0 0 32 32' =
    name === 'mafia' || name === 'outside' || name === 'who' || name === 'word'
      || name === 'charades' || name === 'most-likely' || name === 'word-chain' || name === 'draw'
      ? '0 0 32 32'
      : '0 0 24 24';

  const classNames = ['fable-icon', className].filter(Boolean).join(' ');
  return (
    <svg
      className={classNames}
      viewBox={viewBox}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'arrow' && <path d="M5 12h14M12 5l7 7-7 7" />}
      {name === 'chevron-up' && <path d="m6 14 6-6 6 6" />}
      {name === 'chevron-down' && <path d="m6 10 6 6 6-6" />}
      {name === 'settings' && (
        <>
          <circle cx="12" cy="12" r="3.1" />
          <path d="m19.2 14.8.8.6-1.6 2.8-1-.5a6.8 6.8 0 0 1-1.6.9l-.2 1.2H8.5l-.2-1.2a6.8 6.8 0 0 1-1.6-.9l-1 .5-1.6-2.8.8-.6a7 7 0 0 1 0-1.9l-.8-.6 1.6-2.8 1 .5a6.8 6.8 0 0 1 1.6-.9l.2-1.2h7.1l.2 1.2a6.8 6.8 0 0 1 1.6.9l1-.5 1.6 2.8-.8.6a7 7 0 0 1 0 1.9Z" />
        </>
      )}
      {name === 'users' && (
        <path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM16 4.3a3.5 3.5 0 0 1 0 6.7M17 15h.5a3.5 3.5 0 0 1 3.5 3.5V20" />
      )}
      {name === 'home' && <path d="m3.5 10 8.5-7 8.5 7v10.5H14v-6h-4v6H3.5Z" />}
      {name === 'games' && (
        <>
          <path d="M6 7.5h12a3 3 0 0 1 2.8 2l1.2 4.4a2.4 2.4 0 0 1-3.8 2.5l-2.1-1.7H7.9l-2.1 1.7A2.4 2.4 0 0 1 2 13.9L3.2 9.5a3 3 0 0 1 2.8-2Z" />
          <path d="M8 10v4M6 12h4M16.5 11.5h.1M18.5 13.5h.1" />
        </>
      )}
      {name === 'language' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.5 12h17M12 3c2.3 2.5 3.4 5.5 3.4 9S14.3 18.5 12 21M12 3C9.7 5.5 8.6 8.5 8.6 12s1.1 6.5 3.4 9" />
        </>
      )}
      {name === 'profile' && (
        <g fill="currentColor" stroke="none">
          <circle cx="12" cy="7.5" r="3.5" />
          <path d="M5 20c.4-4.1 2.7-6.2 7-6.2s6.6 2.1 7 6.2" />
        </g>
      )}
      {name === 'mafia' && (
        <>
          <path d="M5 21c1.7-5.1 5.3-7.7 11-7.7 5.4 0 9 2.5 11 7.7H5Z" />
          <path d="M9 13.5c1.1-4.9 3.5-7.3 7-7.3s5.9 2.4 7 7.3M3.5 23.5h25" />
        </>
      )}
      {name === 'outside' && (
        <>
          <circle cx="16" cy="16" r="11.5" />
          <path d="m20.6 11.4-3 7.7-7.7 3 3-7.7 7.7-3ZM16 3l1.3 2.2M29 16l-2.2 1.3" />
        </>
      )}
      {name === 'who' && (
        <>
          <circle cx="14" cy="10" r="5" />
          <path d="M4.5 27c.5-6 3.6-9 9.5-9 4.1 0 6.9 1.6 8.3 4.8M24 8.5c.3-2.3 1.7-3.5 4-3.5 2.2 0 3.6 1.4 3.6 3.3 0 1.5-.8 2.2-2.4 3.4-1.4 1-2 1.8-2 3.3M27 21.5h.1" />
        </>
      )}
      {name === 'word' && (
        <>
          <path d="M16 4.5a9 9 0 0 0-5.8 15.9c1 .8 1.5 1.7 1.7 3.1h8.2c.2-1.4.7-2.3 1.7-3.1A9 9 0 0 0 16 4.5Z" />
          <path d="M12.5 27h7M13.5 30h5M16 9v7M12.5 12.5H19.5" />
        </>
      )}
      {name === 'charades' && (
        <>
          <path d="M4 8.5h11.5v13H4zM16.5 8.5H28v13H16.5z" />
          <path d="M8 13h.1M11 13h.1M7 17c1.5 1.5 3 1.5 4.5 0M20 13h.1M23 13h.1M19 17c1.5 1.5 3 1.5 4.5 0" />
        </>
      )}
      {name === 'most-likely' && (
        <>
          <circle cx="8" cy="10" r="3" />
          <circle cx="24" cy="10" r="3" />
          <circle cx="16" cy="7" r="3" />
          <path d="M2.5 25c.3-5 2.1-7.5 5.5-7.5 2.1 0 3.5.8 4.4 2.5M19.6 20c.9-1.7 2.3-2.5 4.4-2.5 3.4 0 5.2 2.5 5.5 7.5M10.5 27c.3-6.1 2.1-9.2 5.5-9.2s5.2 3.1 5.5 9.2Z" />
        </>
      )}
      {name === 'word-chain' && (
        <path d="M12.5 20.5 9 24a5 5 0 0 1-7-7l5-5a5 5 0 0 1 7 0M19.5 11.5 23 8a5 5 0 0 1 7 7l-5 5a5 5 0 0 1-7 0M10 22l12-12" />
      )}
      {name === 'draw' && (
        <path d="m6 22 13-13 5 5-13 13H6v-5ZM17.5 10.5l3-3a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3l-3 3M5 5h8M5 9h5" />
      )}
    </svg>
  );
}
