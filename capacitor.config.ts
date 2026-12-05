import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hatacke.rubezh',
  appName: 'Рубеж: Хроники Разлома',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#050810',
  },
};

export default config;
