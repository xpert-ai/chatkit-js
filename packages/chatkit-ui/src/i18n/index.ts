import { normalizeRequestLanguage } from '@xpert-ai/chatkit-types';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enUS from './locales/en-US.json';
import zhCN from './locales/zh-CN.json';
import zhHant from './locales/zh-Hant.json';
import { floatingChatTranslations } from './floating-chat';

const localeStorageKey = 'chatkit:locale';

export const supportedLocales = ['en-US', 'zh-CN', 'zh-Hant'] as const;
export type SupportedLocale = (typeof supportedLocales)[number];

const defaultLocale: SupportedLocale = 'en-US';

function normalizeLocale(locale?: string | null): SupportedLocale {
  const normalized = normalizeRequestLanguage(locale);
  if (!normalized) return defaultLocale;
  if (normalized === 'zh-Hant') return 'zh-Hant';
  if (normalized.startsWith('zh')) return 'zh-CN';
  return defaultLocale;
}

function getStoredLocale(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(localeStorageKey);
  } catch {
    return null;
  }
}

function getBrowserLocale(): string | null {
  if (typeof navigator === 'undefined') return null;
  return navigator.language || null;
}

export function initI18n() {
  if (i18n.isInitialized) return i18n;

  const initialLocale = normalizeLocale(
    getStoredLocale() ?? getBrowserLocale(),
  );

  void i18n.use(initReactI18next).init({
    resources: {
      'en-US': {
        translation: {
          ...enUS,
          workbench: {
            ...enUS.workbench,
            floatingChat: floatingChatTranslations['en-US'],
          },
        },
      },
      'zh-CN': {
        translation: {
          ...zhCN,
          workbench: {
            ...zhCN.workbench,
            floatingChat: floatingChatTranslations['zh-CN'],
          },
        },
      },
      'zh-Hant': { translation: zhHant },
    },
    lng: initialLocale,
    fallbackLng: {
      'zh-Hant': ['zh-CN', defaultLocale],
      default: [defaultLocale],
    },
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
    initImmediate: false,
  });

  return i18n;
}

export function setLanguage(locale?: string | null): SupportedLocale {
  const resolved = normalizeLocale(locale);
  initI18n();
  void i18n.changeLanguage(resolved);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(localeStorageKey, resolved);
    } catch {
      // ignore storage errors
    }
  }

  return resolved;
}

export function getLanguage(): SupportedLocale {
  if (i18n.isInitialized) {
    return normalizeLocale(i18n.language);
  }
  return normalizeLocale(getStoredLocale() ?? getBrowserLocale());
}

export { i18n };
