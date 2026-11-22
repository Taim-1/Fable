import { useNavigationStore } from '@/stores/navigation-store';
import type { NavigationParams } from '@/types/navigation';

export function useNavigation() {
  const screenStack = useNavigationStore((state) => state.screenStack);
  const modalStack = useNavigationStore((state) => state.modalStack);
  const initialized = useNavigationStore((state) => state.initialized);
  const initialize = useNavigationStore((state) => state.initialize);
  const pushAction = useNavigationStore((state) => state.push);
  const replaceAction = useNavigationStore((state) => state.replace);
  const resetAction = useNavigationStore((state) => state.reset);
  const presentModalAction = useNavigationStore((state) => state.presentModal);
  const dismissModalAction = useNavigationStore((state) => state.dismissModal);
  const popAction = useNavigationStore((state) => state.pop);
  const canGoBackAction = useNavigationStore((state) => state.canGoBack);

  return {
    screenStack,
    modalStack,
    currentScreen: screenStack[screenStack.length - 1],
    currentModal: modalStack[modalStack.length - 1],
    initialized,
    initialize,
    push: (screenId: string, params?: NavigationParams) => pushAction(screenId, params),
    replace: (screenId: string, params?: NavigationParams) => replaceAction(screenId, params),
    reset: (screenId: string, params?: NavigationParams) => resetAction(screenId, params),
    presentModal: (modalId: string, params?: NavigationParams) => presentModalAction(modalId, params),
    dismissModal: dismissModalAction,
    pop: popAction,
    canGoBack: canGoBackAction,
  };
}
