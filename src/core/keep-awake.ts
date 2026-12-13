import { Capacitor, registerPlugin } from '@capacitor/core';

interface KeepAwakePlugin {
  setEnabled(options: { readonly enabled: boolean }): Promise<void>;
}

const NativeKeepAwake = registerPlugin<KeepAwakePlugin>('FableKeepAwake');
let keepAwakeQueue: Promise<void> = Promise.resolve();

/** Keep the Android display awake only while a FABLE game session is active. */
export function setKeepAwake(enabled: boolean): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return Promise.resolve();
  keepAwakeQueue = keepAwakeQueue
    .catch(() => undefined)
    .then(() => NativeKeepAwake.setEnabled({ enabled }))
    .catch(() => undefined);
  return keepAwakeQueue;
}
