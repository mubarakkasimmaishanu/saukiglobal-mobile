import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.saukiglobal.app',
  appName: 'SaukiGlobal',
  webDir: 'dist',
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    SystemBars: {
      style: "DARK",
      insetsHandling: "css",
    },
  },
};

export default config;
