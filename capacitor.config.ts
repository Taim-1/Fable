import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.fable.party',
  appName: 'FABLE',
  webDir: 'dist',
  server: { androidScheme: 'https' },
};

export default config;