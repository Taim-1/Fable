import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import type { BackInputAdapter } from '@/engine/navigation/back-input-adapter';

export type NativeBackErrorReporter = (error: unknown) => void;

export class CapacitorAndroidBackAdapter implements BackInputAdapter {
  constructor(private readonly onError: NativeBackErrorReporter = () => undefined) {}

  start(onBack: () => boolean, onUnhandledBack: () => void): () => void {
    if (Capacitor.getPlatform() !== 'android') return () => undefined;

    let disposed = false;
    let listenerHandle: PluginListenerHandle | undefined;

    void CapacitorApp.addListener('backButton', () => {
      if (onBack()) return;
      onUnhandledBack();
    }).then((handle) => {
      if (disposed) {
        void handle.remove().catch(this.onError);
        return;
      }
      listenerHandle = handle;
    }).catch(this.onError);

    return () => {
      disposed = true;
      if (listenerHandle !== undefined) {
        void listenerHandle.remove().catch(this.onError);
        listenerHandle = undefined;
      }
    };
  }
}
