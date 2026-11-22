export type NavigationValue =
  | string
  | number
  | boolean
  | null
  | readonly NavigationValue[]
  | { readonly [key: string]: NavigationValue };

export type NavigationParams = Readonly<Record<string, NavigationValue>>;

export interface NavigationEntry {
  readonly entryId: string;
  readonly screenId: string;
  readonly params: NavigationParams;
}

export interface NavigationModalEntry {
  readonly entryId: string;
  readonly modalId: string;
  readonly params: NavigationParams;
}

export interface NavigationState {
  readonly screenStack: readonly NavigationEntry[];
  readonly modalStack: readonly NavigationModalEntry[];
  readonly initialized: boolean;
}
