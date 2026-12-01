import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kadipos.app',
  appName: 'Kadi POS',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    hostname: 'kadi-pos.vercel.app',
    allowNavigation: [
      'kadi-pos.vercel.app',
      'kadi-pos.firebaseapp.com',
      '*.firebaseapp.com',
      '*.googleapis.com',
      'accounts.google.com'
    ]
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false
  }
};

export default config;
