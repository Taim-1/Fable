# Settings Engine

## Goal
Provide one typed, framework-agnostic source of truth for sound, accessibility and performance preferences.

## Defaults
Volume levels are normalized to the inclusive range 0–1. The initial mix is Master 0.85, Music 0.70, SFX 0.80 and Ambient 0.55. These are starting defaults, not hard limits.

## Persistence
The engine stores a versioned document under the settings category. It normalizes partial or malformed values against safe defaults, migrates unversioned documents, and never overwrites a document whose schema version is newer than the running application.

## Audio controls
Master, Music, SFX and Ambient channels are independent. Interface, gameplay and notification sounds use the SFX channel. Voice is intentionally not implemented yet. Muting Master captures the exact previous master level; unmuting restores it. Changing the intended master level while muted updates the restore value without unmuting.

## Accessibility and performance
The model includes Reduce Motion, Disable Particles, Disable Flash Effects, Disable Screen Shake, Large UI, High Contrast, Reduced Transparency, and the five performance modes: Ultra, High, Balanced, Battery Saver and Automatic.

## Verification
Unit tests cover defaults, hydration, migration, invalid-volume handling, mute restoration, future-schema protection, storage failure and hydration/update races. The Zustand store bridge is tested separately.

## Assumptions
The uploaded build brief names typed settings, volume clamping and schema-safe hydration as the milestone acceptance points, but does not define numeric volume defaults. The starting values above are provisional and can be tuned from the UI after the Audio Engine is connected.
