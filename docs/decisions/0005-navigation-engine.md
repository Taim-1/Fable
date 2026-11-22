# Navigation Engine

## Goal
Provide a framework-agnostic navigation state machine for a single-device party game. V1 uses in-memory stacks and does not use URL routing.

## Stack contract
- The screen stack always contains at least one entry.
- push adds a screen; replace swaps only the active screen; reset installs one root screen and clears all modals.
- presentModal adds a modal entry; dismissModal removes only the top modal and never falls through to the screen stack.
- pop is the unified back action: dismiss the top modal first, otherwise pop a screen if more than one exists. It never empties the screen stack.
- Modal and screen entries carry immutable, JSON-serializable params.

## Back inputs
- Browser Escape calls the unified pop action and only consumes the key when navigation handled it.
- Android hardware back uses @capacitor/app 6.0.3, matching the existing Capacitor 6 line. If the root stack cannot go back, the native app is minimized.
- Back-input listeners are attached once, disposed safely and isolated from one another.
- The root fallback is injectable so an active-game exit confirmation can be connected by the dialog/overlay milestone.

## React integration
A thin Zustand mirror and useNavigation hook expose state and commands. The home theme picker is the first real modal-stack consumer; pressing Escape closes it through the same navigation path used for Android back.

## Verification
Tests cover stack invariants, LIFO behavior, modal priority, replace/reset, dismiss-without-fallthrough, event emission, immutable params, invalid inputs, adapter lifecycle, error isolation and React-store synchronization. Playwright verifies Escape closes the theme picker.
