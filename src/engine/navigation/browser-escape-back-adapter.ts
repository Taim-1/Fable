import type { BackInputAdapter } from '@/engine/navigation/back-input-adapter';

export class BrowserEscapeBackAdapter implements BackInputAdapter {
  start(onBack: () => boolean): () => void {
    if (typeof window === 'undefined') return () => undefined;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented) return;
      if (onBack()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }
}
