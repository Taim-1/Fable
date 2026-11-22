export interface EngineContract {
  initialize(): Promise<void>;
  destroy(): void;
}

export type EngineMapShape<T> = { [K in keyof T]: EngineContract };
