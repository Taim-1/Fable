import { appEventBus } from '@/engine/event-bus/app-event-bus';
import type { EventBus } from '@/engine/event-bus/event-bus';
import type { BackInputAdapter } from '@/engine/navigation/back-input-adapter';
import type {
  NavigationEntry,
  NavigationModalEntry,
  NavigationParams,
  NavigationState,
  NavigationValue,
} from '@/types/navigation';

export type NavigationStateListener = (state: NavigationState) => void;
export type NavigationErrorReporter = (error: unknown) => void;
export type NavigationIdFactory = () => string;

export interface NavigationEngineOptions {
  readonly initialScreenId?: string;
  readonly events?: EventBus;
  readonly backAdapters?: readonly BackInputAdapter[];
  readonly createId?: NavigationIdFactory;
  readonly onUnhandledBack?: () => void;
  readonly onError?: NavigationErrorReporter;
}

const DEFAULT_INITIAL_SCREEN = 'home';

function validateId(value: string, kind: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(kind + ' must be a non-empty string.');
  }
  return value.trim();
}

function deepFreeze<T extends NavigationValue>(value: T): T {
  if (Array.isArray(value)) {
    for (const item of value) deepFreeze(item);
    return Object.freeze(value) as T;
  }
  if (typeof value === 'object' && value !== null) {
    for (const item of Object.values(value)) deepFreeze(item);
    return Object.freeze(value) as T;
  }
  return value;
}

function cloneParams(params?: NavigationParams): NavigationParams {
  if (params === undefined) return Object.freeze({});
  try {
    const encoded = JSON.stringify(params);
    if (encoded === undefined) throw new TypeError('Parameters are not serializable.');
    return deepFreeze(JSON.parse(encoded) as Record<string, NavigationValue>);
  } catch (error) {
    throw new TypeError('Navigation parameters must be JSON-serializable.', { cause: error });
  }
}

export class NavigationEngine {
  private state: NavigationState;
  private readonly listeners = new Set<NavigationStateListener>();
  private readonly detachBackAdapters: Array<() => void> = [];
  private readonly events: EventBus;
  private readonly backAdapters: readonly BackInputAdapter[];
  private readonly createId: NavigationIdFactory;
  private readonly onUnhandledBack: () => void;
  private readonly onError: NavigationErrorReporter;
  private sequence = 0;
  private initialization: Promise<void> | null = null;

  constructor(options: NavigationEngineOptions = {}) {
    const initialScreenId = validateId(options.initialScreenId ?? DEFAULT_INITIAL_SCREEN, 'Screen id');
    this.events = options.events ?? appEventBus;
    this.backAdapters = options.backAdapters ?? [];
    this.createId = options.createId ?? (() => {
      this.sequence += 1;
      return 'navigation-' + this.sequence.toString(36);
    });
    this.onUnhandledBack = options.onUnhandledBack ?? (() => undefined);
    this.onError = options.onError ?? (() => undefined);

    this.state = Object.freeze({
      screenStack: Object.freeze([this.createScreenEntry(initialScreenId)]),
      modalStack: Object.freeze([]),
      initialized: false,
    });
  }

  getSnapshot(): NavigationState {
    return this.state;
  }

  getCurrentScreen(): NavigationEntry {
    const entry = this.state.screenStack[this.state.screenStack.length - 1];
    if (entry === undefined) throw new Error('Navigation screen stack invariant was violated.');
    return entry;
  }

  getCurrentModal(): NavigationModalEntry | undefined {
    return this.state.modalStack[this.state.modalStack.length - 1];
  }

  canGoBack(): boolean {
    return this.state.modalStack.length > 0 || this.state.screenStack.length > 1;
  }

  subscribe(listener: NavigationStateListener): () => void {
    this.listeners.add(listener);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      this.listeners.delete(listener);
    };
  }

  initialize(): Promise<void> {
    if (this.state.initialized) return Promise.resolve();
    if (this.initialization !== null) return this.initialization;

    this.initialization = Promise.resolve().then(() => {
      for (const adapter of this.backAdapters) {
        try {
          this.detachBackAdapters.push(adapter.start(
            () => this.pop(),
            () => this.runUnhandledBack(),
          ));
        } catch (error) {
          this.reportError(error);
        }
      }
      this.commit({ ...this.state, initialized: true });
    }).finally(() => {
      this.initialization = null;
    });

    return this.initialization;
  }

  push(screenId: string, params?: NavigationParams): NavigationEntry {
    const entry = this.createScreenEntry(validateId(screenId, 'Screen id'), params);
    this.commit({ ...this.state, screenStack: [...this.state.screenStack, entry] });
    this.emitScreenChange(entry.screenId);
    return entry;
  }

  replace(screenId: string, params?: NavigationParams): NavigationEntry {
    const entry = this.createScreenEntry(validateId(screenId, 'Screen id'), params);
    this.commit({ ...this.state, screenStack: [...this.state.screenStack.slice(0, -1), entry] });
    this.emitScreenChange(entry.screenId);
    return entry;
  }

  reset(screenId: string, params?: NavigationParams): NavigationEntry {
    const entry = this.createScreenEntry(validateId(screenId, 'Screen id'), params);
    this.commit({ ...this.state, screenStack: [entry], modalStack: [] });
    this.emitScreenChange(entry.screenId);
    return entry;
  }

  presentModal(modalId: string, params?: NavigationParams): NavigationModalEntry {
    const modal = this.createModalEntry(validateId(modalId, 'Modal id'), params);
    this.commit({ ...this.state, modalStack: [...this.state.modalStack, modal] });
    return modal;
  }

  dismissModal(): boolean {
    if (this.state.modalStack.length === 0) return false;
    this.commit({ ...this.state, modalStack: this.state.modalStack.slice(0, -1) });
    return true;
  }

  pop(): boolean {
    if (this.state.modalStack.length > 0) return this.dismissModal();
    if (this.state.screenStack.length <= 1) return false;

    const screenStack = this.state.screenStack.slice(0, -1);
    this.commit({ ...this.state, screenStack });
    this.emitScreenChange(this.getCurrentScreen().screenId);
    return true;
  }

  destroy(): void {
    for (const detach of this.detachBackAdapters.splice(0).reverse()) {
      try {
        detach();
      } catch (error) {
        this.reportError(error);
      }
    }
    if (this.state.initialized) this.commit({ ...this.state, initialized: false });
  }

  private createScreenEntry(screenId: string, params?: NavigationParams): NavigationEntry {
    return Object.freeze({ entryId: this.createId(), screenId, params: cloneParams(params) });
  }

  private createModalEntry(modalId: string, params?: NavigationParams): NavigationModalEntry {
    return Object.freeze({ entryId: this.createId(), modalId, params: cloneParams(params) });
  }

  private commit(nextState: NavigationState): void {
    this.state = Object.freeze({
      screenStack: Object.freeze([...nextState.screenStack]),
      modalStack: Object.freeze([...nextState.modalStack]),
      initialized: nextState.initialized,
    });
    for (const listener of [...this.listeners]) {
      try {
        listener(this.state);
      } catch (error) {
        this.reportError(error);
      }
    }
  }

  private emitScreenChange(screenId: string): void {
    this.events.emit('screen:change', { screenId });
  }

  private runUnhandledBack(): void {
    try {
      this.onUnhandledBack();
    } catch (error) {
      this.reportError(error);
    }
  }

  private reportError(error: unknown): void {
    try {
      this.onError(error);
    } catch {
      // Navigation remains usable even when diagnostics fail.
    }
  }
}
