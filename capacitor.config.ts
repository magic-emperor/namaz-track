import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.journeytoallah.namaz',
  appName: 'My Journey to Allah',
  webDir: 'dist',
  backgroundColor: '#0F1612',
  android: {
    allowMixedContent: false,
    captureInput: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: '#0F1612',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0F1612',
      overlaysWebView: false,
    },
  },
};

export default config;
