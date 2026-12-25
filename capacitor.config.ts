import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.thelexaa.complices',
  appName: 'Complices',
  webDir: 'dist-native',
  backgroundColor: '#1B1613',
  plugins: {
    // Short launch screen: the app hides it after its first render, this delay is the safety net.
    SplashScreen: { launchShowDuration: 1500, launchAutoHide: true, backgroundColor: '#1B1613', showSpinner: false },
  },
};

export default config;
