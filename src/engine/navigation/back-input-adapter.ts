export type BackAction = () => boolean;
export type UnhandledBackAction = () => void;

export interface BackInputAdapter {
  start(onBack: BackAction, onUnhandledBack: UnhandledBackAction): () => void;
}
