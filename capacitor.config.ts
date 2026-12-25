import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Beta branch: its own id and name, so it installs next to the store app.
  appId: 'io.github.thelexaa.complices.beta',
  appName: 'Complices Beta',
  webDir: 'dist-native',
  backgroundColor: '#1B1613',
  plugins: {
    // Transactions are closed by the app, once the purchase is granted and saved (native/purchases.ts).
    NativePurchases: { autoFinishTransactions: false },
    LocalNotifications: { smallIcon: 'ic_stat_complices', iconColor: '#FFB547' },
    // Short launch screen: the app hides it after its first render, this delay is the safety net.
    SplashScreen: { launchShowDuration: 1500, launchAutoHide: true, backgroundColor: '#1B1613', showSpinner: false },
  },
};

export default config;
