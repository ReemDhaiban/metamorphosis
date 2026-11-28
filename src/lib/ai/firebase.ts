/**
 * Firebase setup: App, App Check (required for Firebase AI Logic), AI Logic with
 * the Gemini Developer API backend, and Remote Config for tunable settings.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from 'firebase/app-check';
import { getAI, GoogleAIBackend, type AI } from 'firebase/ai';
import {
  fetchAndActivate,
  getRemoteConfig,
  getValue,
  type RemoteConfig,
} from 'firebase/remote-config';

const env = import.meta.env;

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** Without a Firebase config the app runs in demo mode on local rules only. */
export const firebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

export const REMOTE_DEFAULTS = {
  cloud_model: 'gemini-3.5-flash-lite',
  support_url: 'https://findahelpline.com',
  live_notice_delay_ms: 900,
};

interface Services {
  app: FirebaseApp;
  ai: AI;
  remoteConfig: RemoteConfig;
}

let services: Services | null = null;

export function getServices(): Services | null {
  if (!firebaseConfigured) return null;
  if (services) return services;

  const app = initializeApp(config);

  // App Check protects the Gemini API from abuse. In development the debug
  // provider prints a token in the console to register in the Firebase console.
  if (env.DEV) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = env.VITE_APPCHECK_DEBUG_TOKEN || true;
  }
  const provider = env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY
    ? new ReCaptchaEnterpriseProvider(env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY)
    : env.VITE_RECAPTCHA_V3_SITE_KEY
      ? new ReCaptchaV3Provider(env.VITE_RECAPTCHA_V3_SITE_KEY)
      : null;
  if (provider) {
    initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: true });
  } else {
    console.warn(
      '[Metamorphosis] No reCAPTCHA site key is set, so App Check is not initialized. Cloud requests will be rejected while App Check is enforced.',
    );
  }

  const ai = getAI(app, { backend: new GoogleAIBackend() });

  const remoteConfig = getRemoteConfig(app);
  remoteConfig.settings.minimumFetchIntervalMillis = 60 * 60 * 1000;
  remoteConfig.defaultConfig = REMOTE_DEFAULTS;
  fetchAndActivate(remoteConfig).catch(() => {
    // Offline or not configured yet: the defaults above are used.
  });

  services = { app, ai, remoteConfig };
  return services;
}

export function remoteString(key: keyof typeof REMOTE_DEFAULTS): string {
  const s = getServices();
  if (!s) return String(REMOTE_DEFAULTS[key]);
  return getValue(s.remoteConfig, key).asString() || String(REMOTE_DEFAULTS[key]);
}

export function remoteNumber(key: keyof typeof REMOTE_DEFAULTS): number {
  const s = getServices();
  if (!s) return Number(REMOTE_DEFAULTS[key]);
  return getValue(s.remoteConfig, key).asNumber() || Number(REMOTE_DEFAULTS[key]);
}
