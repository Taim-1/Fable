import type { AppEventMap, AppEventName, EventHandler, Unsubscribe } from '@/types/events';

type AnyEventHandler = (payload: AppEventMap[AppEventName]) => void;
export type EventErrorHandler = (error: unknown, event: AppEventName) => void;

export class EventBus {
  private readonly listeners = new Map<AppEventName, Set<AnyEventHandler>>();

  constructor(private readonly onListenerError: EventErrorHandler = () => undefined) {}

  on<K extends AppEventName>(event: K, handler: EventHandler<K>): Unsubscribe {
    let bucket = this.listeners.get(event);
    if (bucket === undefined) {
      bucket = new Set<AnyEventHandler>();
      this.listeners.set(event, bucket);
    }

    const typedHandler = handler as AnyEventHandler;
    bucket.add(typedHandler);
    let active = true;

    return () => {
      if (!active) return;
      active = false;
      const current = this.listeners.get(event);
      current?.delete(typedHandler);
      if (current?.size === 0) this.listeners.delete(event);
    };
  }

  emit<K extends AppEventName>(event: K, payload: AppEventMap[K]): void {
    const snapshot = [...(this.listeners.get(event) ?? [])];
    for (const handler of snapshot) {
      try {
        handler(payload);
      } catch (error) {
        try {
          this.onListenerError(error, event);
        } catch {
          // Error reporting must never interrupt delivery to other listeners.
        }
      }
    }
  }

  listenerCount(event?: AppEventName): number {
    if (event !== undefined) return this.listeners.get(event)?.size ?? 0;
    let total = 0;
    for (const bucket of this.listeners.values()) total += bucket.size;
    return total;
  }

  clear(event?: AppEventName): void {
    if (event !== undefined) {
      this.listeners.delete(event);
      return;
    }
    this.listeners.clear();
  }
}
