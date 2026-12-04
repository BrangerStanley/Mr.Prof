import type { CapacitorConfig } from '@capacitor/cli';

// La app carga la web alojada en producción (requiere HTTPS).
// En despliegue: MRPROF_WEB_URL=https://tudominio.com npx cap sync
const webUrl = process.env.MRPROF_WEB_URL;

const config: CapacitorConfig = {
  appId: 'com.mrprof.app',
  appName: 'Mr.Prof',
  webDir: 'out',
  server: {
    androidScheme: 'https',
    ...(webUrl ? { url: webUrl } : {}),
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 700,
      backgroundColor: '#2c5f7c',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    Keyboard: {
      resize: 'body',
    },
  },
};

export default config;
