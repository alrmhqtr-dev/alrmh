import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'AlRmh',
  slug: 'alrmh',
  scheme: 'alrmh',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'qa.alrmh.app',
  },
  android: {
    package: 'qa.alrmh.app',
    adaptiveIcon: {
      backgroundColor: '#4A202A',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    bundler: 'metro',
    favicon: './assets/favicon.png',
    name: 'AlRmh — Tailored thobes',
    shortName: 'AlRmh',
    themeColor: '#4A202A',
    backgroundColor: '#FFFFFF',
    lang: 'en',
  },
  plugins: [
    'expo-router',
    'expo-font',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 240, resizeMode: 'contain', backgroundColor: '#4A202A' }],
    'expo-secure-store',
  ],
  experiments: {
    typedRoutes: false,
  },
};

export default config;
