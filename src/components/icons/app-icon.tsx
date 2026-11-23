import type { JSX } from 'react';

export type AppIconName =
  | 'home' | 'palette' | 'settings' | 'more'
  | 'arrow-right' | 'arrow-left' | 'sparkle'
  | 'plus' | 'close' | 'check' | 'circle' | 'download'
  | 'globe' | 'volume' | 'shield' | 'refresh';

interface AppIconProps {
  readonly name: AppIconName;
  readonly size?: number;
  readonly className?: string;
}

const ICONS: Record<AppIconName, JSX.Element> = {
  home: <><path d="m3 10.5 9-7.5 9 7.5"/><path d="M5.5 9.5v10h13v-10"/><path d="M9.5 19.5v-6h5v6"/></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18h1.1a2 2 0 0 0 1.6-3.2 1.7 1.7 0 0 1 1.4-2.8H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15.5" cy="8" r="1"/></>,
  settings: <><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.6 2.6l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 0 1-2.6-2.6l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 0 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 0 1 2.6-2.6l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 0 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 0 1 2.6 2.6l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z" transform="translate(0 1.1) scale(.92) translate(1 0)"/></>,
  more: <><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></>,
  'arrow-right': <><path d="M4 12h15"/><path d="m13 5 7 7-7 7"/></>,
  'arrow-left': <><path d="M20 12H5"/><path d="m11 5-7 7 7 7"/></>,
  sparkle: <><path d="m12 2.8 2.3 6.9 6.9 2.3-6.9 2.3-2.3 6.9-2.3-6.9-6.9-2.3 6.9-2.3 2.3-6.9Z"/><path d="m19 2 .8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8L19 2Z"/></>,
  plus: <><path d="M12 5v14"/><path d="M5 12h14"/></>,
  download: <><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></>,
  close: <><path d="m18 6-12 12"/><path d="M6 6 18 18"/></>,
  check: <path d="m5 12 4.5 4.5L19 7"/>,
  circle: <circle cx="12" cy="12" r="7.5"/>,
  globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></>,
  volume: <><path d="M4 10v4h3l5 4V6l-5 4H4Z"/><path d="M16 9a5 5 0 0 1 0 6M18.5 6.5a9 9 0 0 1 0 11"/></>,
  shield: <><path d="M12 3 20 6v5.5c0 4.6-3.1 7.8-8 9.5-4.9-1.7-8-4.9-8-9.5V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>,
  refresh: <><path d="M20 7v5h-5"/><path d="M4.5 16a8 8 0 0 0 13.9 1.8L20 12M4 17v-5h5"/><path d="M19.5 8A8 8 0 0 0 5.6 6.2L4 7.5"/></>,
};

export function AppIcon({ name, size = 18, className }: AppIconProps): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      className={['app-icon', className].filter(Boolean).join(' ')}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
