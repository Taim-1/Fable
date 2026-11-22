export type PerformanceMode = 'ultra' | 'high' | 'balanced' | 'battery-saver' | 'automatic';
export type VolumeChannel = 'master' | 'music' | 'sfx' | 'ambient';

export interface SoundSettings {
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly sfxVolume: number;
  readonly ambientVolume: number;
  readonly masterMuted: boolean;
  readonly previousMasterVolume: number;
}

export interface AccessibilitySettings {
  readonly reduceMotion: boolean;
  readonly disableParticles: boolean;
  readonly disableFlashEffects: boolean;
  readonly disableScreenShake: boolean;
  readonly largeUi: boolean;
  readonly highContrast: boolean;
  readonly reducedTransparency: boolean;
}

export interface AppSettings {
  readonly sound: SoundSettings;
  readonly accessibility: AccessibilitySettings;
  readonly performanceMode: PerformanceMode;
  readonly useArabicIndicDigits: boolean;
}

export interface SettingsPatch {
  readonly sound?: Partial<SoundSettings>;
  readonly accessibility?: Partial<AccessibilitySettings>;
  readonly performanceMode?: PerformanceMode;
  readonly useArabicIndicDigits?: boolean;
}
